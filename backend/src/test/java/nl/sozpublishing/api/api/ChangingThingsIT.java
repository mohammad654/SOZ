package nl.sozpublishing.api.api;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code api} (§5.7): the other half of every admin screen — change it, give it another
 * status, find it in the list and remove it. The earlier phases only ever saw these addresses
 * refuse a strange id; here each one is used the way the screen uses it, and then with a form that
 * is wrong and with an id that names nothing.
 */
@ItTest
@DisplayName("Changing and removing what is there")
class ChangingThingsIT {

    private static final byte[] PDF =
            "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n".getBytes(StandardCharsets.UTF_8);
    private static final String GHOST = "11111111-2222-4333-8444-555555555555";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    private ApiClient signIn(String ip, String email, String password) {
        ApiClient client = new ApiClient(port).from(ip).primeCsrf();
        ApiClient.Response login = client.post("/api/v1/auth/login",
                Map.of("email", email, "password", password));
        assertThat(login.status()).as("%s signs in: %s", email, login.body()).isEqualTo(200);
        return client;
    }

    private String idIn(String json) {
        int at = json.indexOf("\"id\":\"");
        assertThat(at).as("an id in %s", json).isNotNegative();
        return json.substring(at + 6, json.indexOf('"', at + 6));
    }

    private String publicId(String sql) {
        return db.sql(sql).query(String.class).single();
    }

    /**
     * Some screens answer a change with the whole list again, so the id of the new row is not the
     * first one in the answer: it is looked up by the name the form gave it.
     */
    private String idOf(String table, String column, String value) {
        return db.sql("SELECT public_id FROM " + table
                        + " WHERE upper(" + column + ") = upper(:value) ORDER BY id DESC LIMIT 1")
                .param("value", value).query(String.class).single();
    }

    @Test
    @DisplayName("the catalogue: a genre, an author and a book are changed, found and removed")
    void theCatalogueScreensChangeAndRemove() {
        ApiClient staff = signIn("10.91.0.1", "redactie@demo.sozpublishing.nl", "demo-staff-2026");
        ApiClient owner = signIn("10.91.0.2", "eigenaar@demo.sozpublishing.nl", "demo-owner-2026");
        String mark = UUID.randomUUID().toString().substring(0, 8);

        assertThat(staff.post("/api/v1/admin/genres", Map.of(
                "slug", "golive-change-" + mark,
                "name", Map.of("en", "Before the change"), "sortOrder", 90)).status())
                .as("a genre").isIn(200, 201);
        String genre = idOf("genres", "slug", "golive-change-" + mark);
        String author = idIn(staff.post("/api/v1/admin/authors", Map.of(
                "slug", "golive-writer-" + mark, "name", "Before Change",
                "languages", List.of("en"), "published", true)).body());

        Map<String, Object> book = new LinkedHashMap<>();
        book.put("slug", "golive-change-book-" + mark);
        book.put("language", "en");
        book.put("title", Map.of("en", "Before the change"));
        book.put("price", "19.50");
        book.put("vatRate", "9.00");
        book.put("fixedPrice", false);
        book.put("weightGrams", 400);
        book.put("featured", false);
        book.put("status", "DRAFT");
        book.put("authorIds", List.of(author));
        book.put("genreIds", List.of(genre));
        String bookId = idIn(staff.post("/api/v1/admin/books", book).body());

        // ---- edit
        ApiClient.Response renamedGenre = staff.put("/api/v1/admin/genres/" + genre, Map.of(
                "slug", "golive-change-" + mark,
                "name", Map.of("en", "After the change"), "sortOrder", 91));
        assertThat(renamedGenre.status()).as("the genre is renamed: %s", renamedGenre.body())
                .isEqualTo(200);
        assertThat(renamedGenre.body()).contains("After the change");

        Map<String, Object> changedBook = new LinkedHashMap<>(book);
        changedBook.put("title", Map.of("en", "After the change"));
        changedBook.put("price", "24.95");
        ApiClient.Response savedBook = staff.put("/api/v1/admin/books/" + bookId, changedBook);
        assertThat(savedBook.status()).as("the book is changed: %s", savedBook.body()).isEqualTo(200);
        assertThat(staff.get("/api/v1/admin/books/" + bookId).body())
                .as("and the screen shows the new words").contains("After the change", "24.95");

        ApiClient.Response renamedAuthor = staff.put("/api/v1/admin/authors/" + author, Map.of(
                "slug", "golive-writer-" + mark, "name", "After Change",
                "languages", List.of("en"), "published", true));
        assertThat(renamedAuthor.status()).as("the author is renamed: %s", renamedAuthor.body())
                .isEqualTo(200);

        // ---- status
        ApiClient.Response published = staff.post("/api/v1/admin/books/" + bookId + "/status",
                Map.of("status", "PUBLISHED"));
        assertThat(published.status()).as("the book is published: %s", published.body())
                .isEqualTo(200);
        assertThat(published.body()).contains("PUBLISHED");
        assertThat(staff.post("/api/v1/admin/books/" + bookId + "/status",
                Map.of("status", "NO-SUCH-STATUS")).status()).as("a status that does not exist")
                .isIn(400, 422);
        assertThat(staff.post("/api/v1/admin/books/" + GHOST + "/status",
                Map.of("status", "PUBLISHED")).status()).as("a book that is not there")
                .isEqualTo(404);

        // ---- search
        assertThat(staff.get("/api/v1/admin/books?search=After+the+change").body())
                .as("the list finds the new title").contains(bookId);
        assertThat(staff.get("/api/v1/admin/books?search=" + mark + "-nothing").body())
                .as("and finds nothing for a word that is nowhere").doesNotContain(bookId);
        assertThat(staff.get("/api/v1/admin/authors?search=After+Change").body())
                .as("an author is found by name").contains(author);
        assertThat(staff.get("/api/v1/admin/stock?search=After+the+change").body())
                .as("the stock screen finds the book").contains(bookId);

        // ---- wrong form and an id that names nothing
        assertThat(staff.put("/api/v1/admin/genres/" + genre, Map.of(
                "slug", "", "name", Map.of("en", "Nameless"), "sortOrder", 1)).status())
                .as("a genre without a slug").isIn(400, 422);
        assertThat(staff.put("/api/v1/admin/genres/" + GHOST, Map.of(
                "slug", "golive-ghost-" + mark, "name", Map.of("en", "Nobody"), "sortOrder", 1))
                .status()).as("a genre that is not there").isEqualTo(404);
        assertThat(staff.put("/api/v1/admin/books/" + GHOST, changedBook).status())
                .as("a book that is not there").isEqualTo(404);
        assertThat(owner.delete("/api/v1/admin/books/" + GHOST).status())
                .as("removing a book that is not there").isEqualTo(404);

        // ---- remove, in the order the keys allow
        assertThat(owner.delete("/api/v1/admin/books/" + bookId).status())
                .as("the book goes").isIn(200, 204);
        assertThat(staff.get("/api/v1/admin/books/" + bookId).status())
                .as("and is gone").isEqualTo(404);
        assertThat(owner.delete("/api/v1/admin/authors/" + author).status())
                .as("the author goes").isIn(200, 204);
        assertThat(owner.delete("/api/v1/admin/genres/" + genre).status())
                .as("the genre goes").isIn(200, 204);
    }

    @Test
    @DisplayName("the shop and the words: posts, pages, codes, rates, reviews, messages and orders")
    void theShopAndContentScreensChangeAndRemove() {
        ApiClient staff = signIn("10.91.1.1", "redactie@demo.sozpublishing.nl", "demo-staff-2026");
        String mark = UUID.randomUUID().toString().substring(0, 8);

        // ---- a news item
        String post = idIn(staff.post("/api/v1/admin/posts", Map.of(
                "slug", "golive-change-news-" + mark, "type", "NEWS",
                "title", Map.of("en", "Before the change"),
                "body", Map.of("en", "The words."), "status", "DRAFT")).body());
        ApiClient.Response changedPost = staff.put("/api/v1/admin/posts/" + post, Map.of(
                "slug", "golive-change-news-" + mark, "type", "NEWS",
                "title", Map.of("en", "After the change"),
                "body", Map.of("en", "Other words."), "status", "PUBLISHED"));
        assertThat(changedPost.status()).as("the news item is changed: %s", changedPost.body())
                .isEqualTo(200);
        assertThat(changedPost.body()).contains("After the change", "PUBLISHED");
        assertThat(staff.get("/api/v1/admin/posts?search=After+the+change").body())
                .as("the list finds it").contains(post);
        assertThat(staff.put("/api/v1/admin/posts/" + post, Map.of(
                "slug", "golive-change-news-" + mark, "type", "NONSENSE",
                "title", Map.of("en", "Of no kind"), "status", "DRAFT")).status())
                .as("a kind of post that does not exist").isIn(400, 422);
        assertThat(staff.put("/api/v1/admin/posts/" + GHOST, Map.of(
                "slug", "golive-ghost-news-" + mark, "type", "NEWS",
                "title", Map.of("en", "Nobody"), "status", "DRAFT")).status())
                .as("a news item that is not there").isEqualTo(404);
        assertThat(staff.delete("/api/v1/admin/posts/" + post).status())
                .as("the news item goes").isIn(200, 204);
        assertThat(staff.get("/api/v1/admin/posts/" + post).status()).as("and is gone")
                .isEqualTo(404);

        // ---- a page
        String page = idIn(staff.post("/api/v1/admin/pages", Map.of(
                "slug", "golive-change-page-" + mark, "title", Map.of("en", "Before the change"),
                "body", Map.of("en", "The words."), "legal", false, "concept", true,
                "status", "DRAFT")).body());
        ApiClient.Response changedPage = staff.put("/api/v1/admin/pages/" + page, Map.of(
                "slug", "golive-change-page-" + mark, "title", Map.of("en", "After the change"),
                "body", Map.of("en", "Other words."), "legal", false, "concept", false,
                "status", "PUBLISHED"));
        assertThat(changedPage.status()).as("the page is changed: %s", changedPage.body())
                .isEqualTo(200);
        assertThat(changedPage.body()).contains("After the change");
        assertThat(staff.put("/api/v1/admin/pages/" + GHOST, Map.of(
                "slug", "golive-ghost-page-" + mark, "title", Map.of("en", "Nobody"),
                "legal", false, "concept", true, "status", "DRAFT")).status())
                .as("a page that is not there").isEqualTo(404);

        // ---- a discount code
        assertThat(staff.post("/api/v1/admin/discounts", Map.of(
                "code", "GOLIVE-EDIT-" + mark, "percentage", "15.00",
                "startsOn", LocalDate.now().toString(), "maxUses", 10, "active", true)).status())
                .as("a discount code").isIn(200, 201);
        String discount = idOf("discount_codes", "code", "GOLIVE-EDIT-" + mark);
        ApiClient.Response changedDiscount = staff.put("/api/v1/admin/discounts/" + discount, Map.of(
                "code", "GOLIVE-EDIT-" + mark, "percentage", "20.00",
                "startsOn", LocalDate.now().toString(), "maxUses", 5, "active", false));
        assertThat(changedDiscount.status()).as("the code is changed: %s", changedDiscount.body())
                .isEqualTo(200);
        assertThat(changedDiscount.body()).contains("20.00");
        assertThat(staff.put("/api/v1/admin/discounts/" + discount, Map.of(
                "code", "GOLIVE-EDIT-" + mark, "percentage", "0.00", "active", true)).status())
                .as("a code for nothing").isIn(400, 422);
        assertThat(staff.put("/api/v1/admin/discounts/" + GHOST, Map.of(
                "code", "GOLIVE-GHOST-" + mark, "percentage", "10.00", "active", true)).status())
                .as("a code that is not there").isEqualTo(404);
        assertThat(staff.delete("/api/v1/admin/discounts/" + discount).status())
                .as("the code goes").isIn(200, 204);

        // ---- a shipping rate
        assertThat(staff.post("/api/v1/admin/shipping", Map.of(
                "zone", "GOED" + mark.substring(0, 4), "countries", List.of("NL"),
                "maxWeightGrams", 2000, "amount", "4.95", "toConfirm", false,
                "sortOrder", 98)).status()).as("a shipping rate").isIn(200, 201);
        String shipping = idOf("shipping_rates", "zone", "GOED" + mark.substring(0, 4));
        ApiClient.Response changedRate = staff.put("/api/v1/admin/shipping/" + shipping, Map.of(
                "zone", "GOED" + mark.substring(0, 4), "countries", List.of("NL", "BE"),
                "maxWeightGrams", 3000, "amount", "5.95", "toConfirm", false, "sortOrder", 98));
        assertThat(changedRate.status()).as("the rate is changed: %s", changedRate.body())
                .isEqualTo(200);
        assertThat(changedRate.body()).contains("5.95");
        assertThat(staff.put("/api/v1/admin/shipping/" + GHOST, Map.of(
                "zone", "GHOST", "countries", List.of("NL"), "maxWeightGrams", 1000,
                "amount", "1.00", "toConfirm", false, "sortOrder", 1)).status())
                .as("a rate that is not there").isEqualTo(404);

        // ---- a campaign, made and changed but never sent here
        String campaign = idIn(staff.post("/api/v1/admin/campaigns", Map.of(
                "subject", Map.of("en", "Before the change"),
                "body", Map.of("en", "The words of the letter."), "interest", "BOOKS")).body());
        ApiClient.Response changedCampaign = staff.put("/api/v1/admin/campaigns/" + campaign, Map.of(
                "subject", Map.of("en", "After the change"),
                "body", Map.of("en", "Other words."), "interest", "EVENTS"));
        assertThat(changedCampaign.status()).as("the letter is changed: %s", changedCampaign.body())
                .isEqualTo(200);
        assertThat(changedCampaign.body()).contains("After the change");
        assertThat(staff.put("/api/v1/admin/campaigns/" + campaign, Map.of(
                "subject", Map.of("en", "Of no interest"), "body", Map.of("en", "x"),
                "interest", "NOTHING")).status()).as("an interest that does not exist")
                .isIn(400, 422);
        assertThat(staff.delete("/api/v1/admin/campaigns/" + campaign).status())
                .as("the letter goes").isIn(200, 204);

        // ---- a review, a message and a subscriber of the demo data
        // The demo reviews are all answered already, so the reader writes one that waits.
        ApiClient reader = signIn("10.91.1.2", "lezer@demo.sozpublishing.nl", "demo-reader-2026");
        String reviewedBook = publicId("""
                SELECT b.public_id FROM books b
                JOIN order_items i ON i.book_id = b.id
                JOIN orders o ON o.id = i.order_id
                JOIN users u ON u.id = o.user_id
                WHERE u.email = 'lezer@demo.sozpublishing.nl' AND o.paid_at IS NOT NULL
                  AND NOT EXISTS (SELECT 1 FROM reviews r
                                  WHERE r.book_id = b.id AND r.user_id = o.user_id)
                ORDER BY b.id LIMIT 1""");
        ApiClient.Response written = reader.post("/api/v1/account/reviews", Map.of(
                "bookId", reviewedBook, "rating", 5, "title", "A word about this book",
                "body", "Read in one evening."));
        assertThat(written.status()).as("the reader writes a review: %s", written.body())
                .isIn(200, 201, 202, 204);
        String review = publicId("""
                SELECT public_id FROM reviews WHERE status = 'PENDING'
                ORDER BY id DESC LIMIT 1""");
        ApiClient.Response decided = staff.post("/api/v1/admin/reviews/" + review + "/decision",
                Map.of("approve", true));
        assertThat(decided.status()).as("a review is approved: %s", decided.body()).isEqualTo(200);
        assertThat(db.sql("SELECT status FROM reviews WHERE public_id = CAST(:id AS uuid)")
                .param("id", review).query(String.class).single()).isEqualTo("APPROVED");
        assertThat(staff.post("/api/v1/admin/reviews/" + GHOST + "/decision",
                Map.of("approve", true)).status()).as("a review that is not there").isEqualTo(404);
        assertThat(staff.post("/api/v1/admin/reviews/" + review + "/decision", Map.of())
                .status()).as("a decision that says nothing").isIn(400, 422);
        // The reader takes their own review away again, so the next test still finds a book of
        // theirs to write about, and the account's own delete is proved at the same time.
        assertThat(reader.delete("/api/v1/account/reviews/" + review).status())
                .as("the reader removes their own review").isIn(200, 204);

        // And the same for a message: every demo message has been answered.
        ApiClient.Response asked = new ApiClient(port).from("10.91.1.3").primeCsrf()
                .post("/api/v1/public/contact", Map.of(
                        "name", "A visitor of the go-live test",
                        "email", "contact-" + mark + "@soz.invalid",
                        "phone", "", "subject", "A question",
                        "message", "Is this question kept?", "kind", "GENERAL",
                        "language", "en", "website", ""));
        assertThat(asked.status()).as("the contact form: %s", asked.body()).isIn(200, 202, 204);
        String message = publicId("""
                SELECT public_id FROM contact_messages WHERE handled_at IS NULL
                ORDER BY id DESC LIMIT 1""");
        assertThat(staff.post("/api/v1/admin/messages/" + message + "/handled", Map.of()).status())
                .as("a message is handled").isEqualTo(200);
        assertThat(db.sql("SELECT handled_at FROM contact_messages WHERE public_id = CAST(:id AS uuid)")
                .param("id", message).query(java.time.Instant.class).optional())
                .as("and the moment is kept").isPresent();
        assertThat(staff.post("/api/v1/admin/messages/" + GHOST + "/handled", Map.of()).status())
                .as("a message that is not there").isEqualTo(404);

        String subscriber = publicId("""
                SELECT public_id FROM newsletter_subscribers
                WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NULL LIMIT 1""");
        assertThat(staff.post("/api/v1/admin/newsletter/" + subscriber + "/unsubscribe", Map.of())
                .status()).as("a subscriber is taken off").isEqualTo(200);
        assertThat(staff.post("/api/v1/admin/newsletter/" + GHOST + "/unsubscribe", Map.of())
                .status()).as("a subscriber that is not there").isEqualTo(404);

        // ---- an order on its way (paying itself is out of scope, §2.8)
        String order = publicId("""
                SELECT public_id FROM orders WHERE status = 'PAID' ORDER BY id LIMIT 1""");
        String orderNumber = db.sql("SELECT number FROM orders WHERE public_id = CAST(:id AS uuid)")
                .param("id", order).query(String.class).single();
        ApiClient.Response packed = staff.post("/api/v1/admin/orders/" + order + "/status",
                Map.of("status", "PACKED", "note", "Packed by the go-live test"));
        assertThat(packed.status()).as("the order is packed: %s", packed.body()).isEqualTo(200);
        assertThat(packed.body()).contains("PACKED");
        ApiClient.Response tracked = staff.post("/api/v1/admin/orders/" + order + "/tracking",
                Map.of("carrier", "PostNL", "trackingCode", "GOLIVE" + mark));
        assertThat(tracked.status()).as("and carries its code: %s", tracked.body()).isEqualTo(200);
        assertThat(staff.post("/api/v1/admin/orders/" + order + "/status",
                Map.of("status", "NO-SUCH-STATUS")).status()).as("a status that does not exist")
                .isIn(400, 409, 422);
        assertThat(staff.post("/api/v1/admin/orders/" + GHOST + "/status",
                Map.of("status", "PACKED")).status()).as("an order that is not there")
                .isEqualTo(404);
        assertThat(staff.get("/api/v1/admin/orders?search=" + orderNumber).body())
                .as("the list finds the order by its number").contains(order);
    }

    @Test
    @DisplayName("publishing, the owner's screens and the money that is already there")
    void thePublishingAndOwnerScreensChange() {
        ApiClient staff = signIn("10.91.2.1", "redactie@demo.sozpublishing.nl", "demo-staff-2026");
        ApiClient owner = signIn("10.91.2.2", "eigenaar@demo.sozpublishing.nl", "demo-owner-2026");
        String mark = UUID.randomUUID().toString().substring(0, 8);
        String author = publicId("SELECT public_id FROM authors LIMIT 1");

        // ---- a project of this test, changed, noted, moved and removed
        String project = idIn(staff.post("/api/v1/admin/projects", Map.of(
                "authorId", author, "title", "Before the change", "language", "en")).body());
        ApiClient.Response changed = staff.put("/api/v1/admin/projects/" + project, Map.of(
                "authorId", author, "title", "After the change", "language", "en",
                "expectedPublication", LocalDate.now().plusMonths(6).toString(),
                "internalNote", "Changed by the go-live test"));
        assertThat(changed.status()).as("the project is changed: %s", changed.body()).isEqualTo(200);
        assertThat(changed.body()).contains("After the change");

        ApiClient.Response noted = staff.post("/api/v1/admin/projects/" + project + "/notes",
                Map.of("note", "A word for the writer", "internalNote", "A word for ourselves"));
        assertThat(noted.status()).as("a note is added: %s", noted.body()).isEqualTo(200);

        ApiClient.Response moved = staff.post("/api/v1/admin/projects/" + project + "/phase",
                Map.of("phase", "EDITING", "note", "On to editing"));
        assertThat(moved.status()).as("the project moves on: %s", moved.body()).isEqualTo(200);
        assertThat(moved.body()).contains("EDITING");
        assertThat(staff.post("/api/v1/admin/projects/" + project + "/phase",
                Map.of("phase", "NO-SUCH-PHASE")).status()).as("a phase that does not exist")
                .isIn(400, 422);
        assertThat(staff.post("/api/v1/admin/projects/" + GHOST + "/phase",
                Map.of("phase", "EDITING")).status()).as("a project that is not there")
                .isEqualTo(404);
        assertThat(staff.get("/api/v1/admin/projects?phase=EDITING").body())
                .as("the list of that phase holds it").contains(project);

        // ---- a paper of that project: shown to the writer, hidden again and removed
        String fileId = idIn(staff.postForm("/api/v1/admin/files/documents", Map.of(),
                "file", "plan.pdf", "application/pdf", PDF).body());
        ApiClient.Response document = staff.post("/api/v1/admin/documents", Map.of(
                "projectId", project, "fileId", fileId, "title", "The plan",
                "kind", "OTHER", "visibleToAuthor", false));
        assertThat(document.status()).as("a paper: %s", document.body()).isIn(200, 201);
        String documentId = idOf("documents", "title", "The plan");
        assertThat(staff.post("/api/v1/admin/documents/" + documentId + "/visibility?visible=true",
                null).status()).as("the writer may see it").isEqualTo(200);
        assertThat(db.sql("""
                        SELECT visible_to_author FROM documents
                        WHERE public_id = CAST(:id AS uuid)""")
                .param("id", documentId).query(Boolean.class).single()).isTrue();
        assertThat(staff.post("/api/v1/admin/documents/" + GHOST + "/visibility?visible=true", null)
                .status()).as("a paper that is not there").isEqualTo(404);
        assertThat(staff.delete("/api/v1/admin/documents/" + documentId).status())
                .as("the paper goes").isIn(200, 204);

        // A project that has started is kept, whoever asks; only one still at the intake may go.
        ApiClient.Response keptProject = owner.delete("/api/v1/admin/projects/" + project);
        assertThat(keptProject.status()).as("a project under way stays: %s", keptProject.body())
                .isEqualTo(409);
        assertThat(keptProject.body()).contains("project.state.invalid");
        String fresh = idIn(staff.post("/api/v1/admin/projects", Map.of(
                "authorId", author, "title", "Only at the intake", "language", "en")).body());
        assertThat(owner.delete("/api/v1/admin/projects/" + fresh).status())
                .as("a project at the intake goes").isIn(200, 204);

        // ---- a manuscript of the demo data gets an answer
        String manuscript = publicId("""
                SELECT public_id FROM manuscripts WHERE status IN ('RECEIVED', 'IN_REVIEW') LIMIT 1""");
        ApiClient.Response decision = staff.post("/api/v1/admin/manuscripts/" + manuscript + "/decision",
                Map.of("status", "IN_REVIEW", "note", "We are reading it."));
        assertThat(decision.status()).as("a manuscript is answered: %s", decision.body())
                .isEqualTo(200);
        assertThat(staff.post("/api/v1/admin/manuscripts/" + manuscript + "/decision",
                Map.of("status", "NO-SUCH-STATUS")).status()).as("a decision that means nothing")
                .isIn(400, 422);
        assertThat(staff.post("/api/v1/admin/manuscripts/" + GHOST + "/decision",
                Map.of("status", "IN_REVIEW")).status()).as("a manuscript that is not there")
                .isEqualTo(404);

        // ---- the owner's own screens: a role, a switch and the log
        String reader = publicId("""
                SELECT public_id FROM users WHERE email = 'lezer@demo.sozpublishing.nl'""");
        assertThat(owner.post("/api/v1/owner/users/" + reader + "/role", Map.of("role", "WRITER"))
                .status()).as("a reader becomes a writer").isEqualTo(200);
        assertThat(owner.post("/api/v1/owner/users/" + reader + "/role", Map.of("role", "READER"))
                .status()).as("and a reader again").isEqualTo(200);
        assertThat(owner.post("/api/v1/owner/users/" + reader + "/role", Map.of("role", "KING"))
                .status()).as("a role that does not exist").isIn(400, 422);
        assertThat(owner.post("/api/v1/owner/users/" + GHOST + "/role", Map.of("role", "READER"))
                .status()).as("somebody who is not there").isEqualTo(404);
        assertThat(owner.post("/api/v1/owner/users/" + reader + "/enabled", Map.of("enabled", false))
                .status()).as("an account is switched off").isEqualTo(200);
        assertThat(owner.post("/api/v1/owner/users/" + reader + "/enabled", Map.of("enabled", true))
                .status()).as("and on again").isEqualTo(200);
        assertThat(owner.get("/api/v1/owner/users?search=lezer").body())
                .as("the list finds the account").contains(reader);
        assertThat(owner.get("/api/v1/owner/audit?action=user.role.changed").body())
                .as("and the log holds what was done").contains("user.role.changed");

        // ---- money that is already there: an invoice is sent, paid and credited
        ApiClient.Response invoice = owner.post("/api/v1/owner/finance/invoices", Map.of(
                "type", "SALE", "customerName", "The go-live test",
                "issuedOn", LocalDate.now().toString(),
                "lines", List.of(Map.of("description", "A book", "quantity", "1",
                        "unitPrice", "19.50", "vatRate", "9.00"))));
        assertThat(invoice.status()).as("an invoice: %s", invoice.body()).isIn(200, 201);
        String invoiceId = idIn(invoice.body());
        assertThat(owner.post("/api/v1/owner/finance/invoices/" + invoiceId + "/sent", Map.of())
                .status()).as("it is sent").isEqualTo(200);
        ApiClient.Response paid = owner.post(
                "/api/v1/owner/finance/invoices/" + invoiceId + "/payments",
                Map.of("amount", "21.26", "paidOn", LocalDate.now().toString()));
        assertThat(paid.status()).as("and paid: %s", paid.body()).isEqualTo(200);
        assertThat(paid.body()).contains("PAID");
        assertThat(owner.post("/api/v1/owner/finance/invoices/" + invoiceId + "/credit", Map.of())
                .status()).as("and credited").isEqualTo(200);
        assertThat(owner.post("/api/v1/owner/finance/invoices/" + GHOST + "/sent", Map.of())
                .status()).as("an invoice that is not there").isEqualTo(404);
        assertThat(owner.post("/api/v1/owner/finance/invoices/" + invoiceId + "/payments",
                Map.of("amount", "0.00", "paidOn", LocalDate.now().toString())).status())
                .as("a payment of nothing").isIn(400, 422);

        // ---- a cost of the demo data is changed, and an agreement is ended
        String period = "?from=" + LocalDate.now().withDayOfYear(1)
                + "&to=" + LocalDate.now().withDayOfYear(1).plusYears(1);
        String cost = publicId("""
                SELECT public_id FROM costs WHERE book_id IS NOT NULL ORDER BY id LIMIT 1""");
        String costBook = db.sql("""
                        SELECT b.public_id FROM books b JOIN costs c ON c.book_id = b.id
                        WHERE c.public_id = CAST(:id AS uuid)""")
                .param("id", cost).query(String.class).single();
        Map<String, Object> costForm = new LinkedHashMap<>();
        costForm.put("bookId", costBook);
        costForm.put("description", "Changed by the go-live test");
        costForm.put("category", "PRINTING");
        costForm.put("amount", "123.45");
        costForm.put("incurredOn", LocalDate.now().toString());
        ApiClient.Response changedCost = owner.put(
                "/api/v1/owner/finance/costs/" + cost + period, costForm);
        assertThat(changedCost.status()).as("a cost is changed: %s", changedCost.body())
                .isEqualTo(200);
        assertThat(changedCost.body()).contains("123.45");
        assertThat(owner.put("/api/v1/owner/finance/costs/" + GHOST + period, costForm).status())
                .as("a cost that is not there").isEqualTo(404);

        String agreement = publicId("""
                SELECT public_id FROM agreements WHERE ends_on IS NULL LIMIT 1""");
        assertThat(owner.post("/api/v1/owner/finance/agreements/" + agreement + "/end" + period,
                Map.of("endsOn", LocalDate.now().toString())).status())
                .as("an agreement is ended").isEqualTo(200);
        assertThat(owner.post("/api/v1/owner/finance/agreements/" + GHOST + "/end" + period,
                Map.of("endsOn", LocalDate.now().toString())).status())
                .as("an agreement that is not there").isEqualTo(404);
        assertThat(mark).isNotBlank();
    }
}
