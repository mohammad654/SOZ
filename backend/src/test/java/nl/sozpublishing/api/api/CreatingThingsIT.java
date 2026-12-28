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
 * Phase {@code api} (§5.7): the endpoints that make something new, which the earlier phases only
 * ever called to see them refuse. Each one is called three times: with good data, with data that
 * is wrong, and with an id that names nothing. A refusal must be a refusal with a code, never a
 * fault and never a half-made record.
 */
@ItTest
@DisplayName("Making something new")
class CreatingThingsIT {

    private static final byte[] PDF =
            "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n".getBytes(StandardCharsets.UTF_8);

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

    @Test
    @DisplayName("a genre, an author, a book, a project, a document and a stock movement")
    void theCatalogueAndThePublishingSideCanBeFilled() {
        ApiClient staff = signIn("10.90.0.1", "redactie@demo.sozpublishing.nl", "demo-staff-2026");
        String mark = UUID.randomUUID().toString().substring(0, 8);

        // ---- a genre
        ApiClient.Response genre = staff.post("/api/v1/admin/genres", Map.of(
                "slug", "go-live-" + mark, "name", Map.of("en", "Go live " + mark), "sortOrder", 99));
        assertThat(genre.status()).as("a genre: %s", genre.body()).isIn(200, 201);
        assertThat(staff.post("/api/v1/admin/genres", Map.of(
                "slug", "Not A Slug!", "name", Map.of("en", "Wrong"), "sortOrder", 1)).status())
                .as("a slug with capitals and spaces is refused").isIn(400, 422);

        // ---- an author
        ApiClient.Response author = staff.post("/api/v1/admin/authors", Map.of(
                "slug", "go-live-writer-" + mark, "name", "Go Live Writer " + mark,
                "bio", Map.of("en", "Made by the go-live test."),
                "languages", List.of("en"), "country", "NL", "published", true));
        assertThat(author.status()).as("an author: %s", author.body()).isIn(200, 201);
        String authorId = idIn(author.body());
        assertThat(staff.post("/api/v1/admin/authors", Map.of(
                "slug", "go-live-writer-" + mark, "name", "The same slug again",
                "languages", List.of("en"), "published", true)).status())
                .as("the same slug twice is refused").isIn(400, 409, 422);
        assertThat(staff.post("/api/v1/admin/authors", Map.of(
                "slug", "go-live-nobody-" + mark, "name", "No such user",
                "userId", UUID.randomUUID().toString(),
                "languages", List.of("en"), "published", true)).status())
                .as("an author who names a user that is not there").isIn(400, 404, 422);

        // ---- a book
        Map<String, Object> book = new LinkedHashMap<>();
        book.put("slug", "go-live-book-" + mark);
        book.put("language", "en");
        book.put("title", Map.of("en", "A book from the go-live test"));
        book.put("summaryShort", Map.of("en", "Made by a test."));
        book.put("price", "19.50");
        book.put("vatRate", "9.00");
        book.put("fixedPrice", false);
        book.put("weightGrams", 400);
        book.put("featured", false);
        book.put("status", "DRAFT");
        book.put("authorIds", List.of(authorId));
        ApiClient.Response made = staff.post("/api/v1/admin/books", book);
        assertThat(made.status()).as("a book").isIn(200, 201);
        String bookId = idIn(made.body());

        Map<String, Object> wrongBook = new LinkedHashMap<>(book);
        wrongBook.put("slug", "go-live-book-wrong-" + mark);
        wrongBook.put("price", "-5.00");
        assertThat(staff.post("/api/v1/admin/books", wrongBook).status())
                .as("a price below nothing is refused").isIn(400, 422);

        Map<String, Object> noAuthor = new LinkedHashMap<>(book);
        noAuthor.put("slug", "go-live-book-ghost-" + mark);
        noAuthor.put("authorIds", List.of(UUID.randomUUID().toString()));
        assertThat(staff.post("/api/v1/admin/books", noAuthor).status())
                .as("a book by an author who is not there").isIn(400, 404, 422);

        // ---- stock
        ApiClient.Response stock = staff.post("/api/v1/admin/stock/movements", Map.of(
                "bookId", bookId, "quantity", 5, "reason", "PRINT_RUN", "note", "go-live test"));
        assertThat(stock.status()).as("copies arrive: %s", stock.body()).isIn(200, 201);
        assertThat(db.sql("SELECT stock FROM books WHERE public_id = CAST(:id AS uuid)")
                .param("id", bookId).query(Integer.class).single())
                .as("the stock went up by five").isEqualTo(5);
        assertThat(staff.post("/api/v1/admin/stock/movements", Map.of(
                "bookId", bookId, "quantity", -99, "reason", "PRINT_RUN")).status())
                .as("more copies may not leave than there are").isIn(400, 409, 422);
        assertThat(staff.post("/api/v1/admin/stock/movements", Map.of(
                "bookId", UUID.randomUUID().toString(), "quantity", 1, "reason", "PRINT_RUN")).status())
                .as("a book that is not there").isEqualTo(404);

        // ---- a project
        ApiClient.Response project = staff.post("/api/v1/admin/projects", Map.of(
                "authorId", authorId, "title", "A project from the go-live test",
                "language", "en", "internalNote", "Made by a test."));
        assertThat(project.status()).as("a project: %s", project.body()).isIn(200, 201);
        String projectId = idIn(project.body());
        assertThat(staff.post("/api/v1/admin/projects", Map.of(
                "authorId", authorId, "title", "", "language", "en")).status())
                .as("a project without a title").isIn(400, 422);
        assertThat(staff.post("/api/v1/admin/projects", Map.of(
                "authorId", UUID.randomUUID().toString(), "title", "Nobody's project",
                "language", "en")).status()).as("a project for an author who is not there")
                .isIn(400, 404, 422);

        // ---- a file and a document
        ApiClient.Response pdf = staff.postForm("/api/v1/admin/files/pdf", Map.of(),
                "file", "proof.pdf", "application/pdf", PDF);
        assertThat(pdf.status()).as("a pdf: %s", pdf.body()).isIn(200, 201);
        String pdfId = idIn(pdf.body());
        ApiClient.Response documentFile = staff.postForm("/api/v1/admin/files/documents", Map.of(),
                "file", "contract.pdf", "application/pdf", PDF);
        assertThat(documentFile.status()).as("a document file: %s", documentFile.body())
                .isIn(200, 201);
        String documentFileId = idIn(documentFile.body());

        ApiClient.Response document = staff.post("/api/v1/admin/documents", Map.of(
                "projectId", projectId, "fileId", documentFileId, "title", "The contract",
                "kind", "CONTRACT", "visibleToAuthor", true));
        assertThat(document.status()).as("a document: %s", document.body()).isIn(200, 201);
        assertThat(staff.post("/api/v1/admin/documents", Map.of(
                "projectId", projectId, "fileId", UUID.randomUUID().toString(),
                "title", "A file that is not there", "kind", "CONTRACT", "visibleToAuthor", false))
                .status()).as("a document without its file").isIn(400, 404, 422);
        assertThat(staff.post("/api/v1/admin/documents", Map.of(
                "projectId", projectId, "fileId", pdfId, "title", "", "kind", "CONTRACT",
                "visibleToAuthor", false)).status()).as("a document without a title").isIn(400, 422);
    }

    @Test
    @DisplayName("a post, a page, a discount code and a shipping rate")
    void theShopAndTheWordsCanBeFilled() {
        ApiClient staff = signIn("10.90.1.1", "redactie@demo.sozpublishing.nl", "demo-staff-2026");
        String mark = UUID.randomUUID().toString().substring(0, 8);

        ApiClient.Response post = staff.post("/api/v1/admin/posts", Map.of(
                "slug", "go-live-news-" + mark, "type", "NEWS",
                "title", Map.of("en", "News from the go-live test"),
                "intro", Map.of("en", "A short intro."),
                "body", Map.of("en", "The words of the news item."),
                "status", "DRAFT"));
        assertThat(post.status()).as("a news item: %s", post.body()).isIn(200, 201);
        assertThat(staff.post("/api/v1/admin/posts", Map.of(
                "slug", "go-live-news-wrong-" + mark, "type", "NONSENSE",
                "title", Map.of("en", "Of no kind"), "status", "DRAFT")).status())
                .as("a kind of post that does not exist").isIn(400, 422);

        ApiClient.Response page = staff.post("/api/v1/admin/pages", Map.of(
                "slug", "go-live-page-" + mark, "title", Map.of("en", "A page"),
                "body", Map.of("en", "The words of the page."), "legal", false,
                "concept", true, "status", "DRAFT"));
        assertThat(page.status()).as("a page: %s", page.body()).isIn(200, 201);
        assertThat(staff.post("/api/v1/admin/pages", Map.of(
                "slug", "go-live-page-" + mark, "title", Map.of("en", "The same slug"),
                "legal", false, "concept", true, "status", "DRAFT")).status())
                .as("the same page twice").isIn(400, 409, 422);

        ApiClient.Response discount = staff.post("/api/v1/admin/discounts", Map.of(
                "code", "GOLIVE-" + mark, "percentage", "15.00",
                "startsOn", LocalDate.now().toString(),
                "endsOn", LocalDate.now().plusMonths(1).toString(),
                "maxUses", 10, "active", true));
        assertThat(discount.status()).as("a discount code: %s", discount.body()).isIn(200, 201);
        assertThat(staff.post("/api/v1/admin/discounts", Map.of(
                "code", "GOLIVE-WRONG-" + mark, "percentage", "0.00", "active", true)).status())
                .as("a discount of nothing").isIn(400, 422);
        assertThat(staff.post("/api/v1/admin/discounts", Map.of(
                "code", "GOLIVE-" + mark, "percentage", "10.00", "active", true)).status())
                .as("the same code twice").isIn(400, 409, 422);

        ApiClient.Response shipping = staff.post("/api/v1/admin/shipping", Map.of(
                "zone", "GOLIVE" + mark.substring(0, 4), "countries", List.of("NL", "BE"),
                "maxWeightGrams", 2000, "amount", "4.95", "deliveryDays", "1-2",
                "toConfirm", false, "sortOrder", 99));
        assertThat(shipping.status()).as("a shipping rate: %s", shipping.body()).isIn(200, 201);
        assertThat(staff.post("/api/v1/admin/shipping", Map.of(
                "zone", "", "countries", List.of("NL"), "maxWeightGrams", 100,
                "amount", "1.00", "toConfirm", false, "sortOrder", 1)).status())
                .as("a rate without a zone").isIn(400, 422);
    }

    @Test
    @DisplayName("a payout, the basket price, the withdrawal check and the account's mail choices")
    void theRestOfTheRequestsAnswerProperly() {
        ApiClient owner = signIn("10.90.2.1", "eigenaar@demo.sozpublishing.nl", "demo-owner-2026");
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Europe/Amsterdam"));
        String period = "?from=" + today.minusMonths(1) + "&to=" + today.plusDays(1);

        String authorWithAgreement = db.sql("""
                        SELECT a.public_id FROM authors a
                        WHERE EXISTS (SELECT 1 FROM agreements g WHERE g.author_id = a.id)
                        ORDER BY a.id LIMIT 1
                        """)
                .query(String.class)
                .single();
        ApiClient.Response payout = owner.post("/api/v1/owner/finance/payouts" + period, Map.of(
                "authorId", authorWithAgreement, "amount", "50.00",
                "paidOn", today.toString(), "method", "BANK", "reference", "go-live",
                "note", "Made by the go-live test"));
        assertThat(payout.status()).as("a payout: %s", payout.body()).isIn(200, 201);
        assertThat(owner.post("/api/v1/owner/finance/payouts" + period, Map.of(
                "authorId", authorWithAgreement, "amount", "0.00", "paidOn", today.toString()))
                .status()).as("a payout of nothing").isIn(400, 422);
        assertThat(owner.post("/api/v1/owner/finance/payouts" + period, Map.of(
                "authorId", UUID.randomUUID().toString(), "amount", "10.00",
                "paidOn", today.toString())).status())
                .as("a payout to somebody who is not there").isEqualTo(404);

        // ---- the basket price, which saves nothing
        ApiClient visitor = new ApiClient(port).from("10.90.2.2").primeCsrf();
        String book = db.sql("""
                        SELECT public_id FROM books WHERE status = 'PUBLISHED' AND stock > 0
                        ORDER BY id LIMIT 1
                        """)
                .query(String.class)
                .single();
        int ordersBefore = db.sql("SELECT count(*) FROM orders").query(Integer.class).single();
        ApiClient.Response price = visitor.post("/api/v1/public/cart/price", Map.of(
                "items", List.of(Map.of("bookId", book, "quantity", 2)),
                "country", "NL", "language", "en"));
        assertThat(price.status()).as("what the basket costs: %s", price.body()).isEqualTo(200);
        assertThat(price.body()).as("with a total").contains("\"total\":");
        assertThat(db.sql("SELECT count(*) FROM orders").query(Integer.class).single())
                .as("and nothing was saved").isEqualTo(ordersBefore);
        assertThat(visitor.post("/api/v1/public/cart/price", Map.of(
                "items", List.of(), "country", "NL", "language", "en")).status())
                .as("an empty basket").isIn(400, 422);
        // A line of the basket that names no published book is a form problem, not a missing page,
        // and the answer says no more than that: an unknown id and an unpublished book read alike.
        assertThat(visitor.post("/api/v1/public/cart/price", Map.of(
                "items", List.of(Map.of("bookId", UUID.randomUUID().toString(), "quantity", 1)),
                "country", "NL", "language", "en")).status())
                .as("a book that is not there").isEqualTo(400);

        // ---- the withdrawal check: step one of the form, which saves nothing either
        Map<String, Object> paid = db.sql("""
                        SELECT number, email FROM orders WHERE status = 'PAID' AND paid_at IS NOT NULL
                        ORDER BY id LIMIT 1
                        """)
                .query()
                .singleRow();
        ApiClient.Response check = visitor.post("/api/v1/public/withdrawals/check", Map.of(
                "orderNumber", paid.get("number"), "email", paid.get("email")));
        assertThat(check.status()).as("the withdrawal check: %s", check.body()).isEqualTo(200);
        assertThat(visitor.post("/api/v1/public/withdrawals/check", Map.of(
                "orderNumber", "2026-999999", "email", paid.get("email")))
                .status()).as("an order number that is not there").isEqualTo(404);
        assertThat(visitor.post("/api/v1/public/withdrawals/check", Map.of(
                "orderNumber", paid.get("number"), "email", "someone-else@example.com"))
                .status()).as("the right number with the wrong address").isEqualTo(404);

        // ---- the mail choices of an account
        ApiClient reader = signIn("10.90.2.3", "lezer@demo.sozpublishing.nl", "demo-reader-2026");
        ApiClient.Response choices = reader.put("/api/v1/account/mail-choices", Map.of(
                "wantsBooks", true, "wantsEvents", false, "wantsOffers", true,
                "marketingConsent", true));
        assertThat(choices.status()).as("the mail choices: %s", choices.body()).isIn(200, 202, 204);
        assertThat(db.sql("""
                        SELECT marketing_consent_at FROM users WHERE email = 'lezer@demo.sozpublishing.nl'
                        """).query(java.time.Instant.class).optional())
                .as("the yes is written down with its moment").isPresent();
        ApiClient.Response off = reader.put("/api/v1/account/mail-choices", Map.of(
                "wantsBooks", false, "wantsEvents", false, "wantsOffers", false,
                "marketingConsent", false));
        assertThat(off.status()).as("and can be taken back").isIn(200, 202, 204);

        // ---- the writer marks every notification as read
        ApiClient writer = signIn("10.90.2.4", "schrijver@demo.sozpublishing.nl", "demo-writer-2026");
        ApiClient.Response read = writer.post("/api/v1/writer/notifications/read", Map.of());
        assertThat(read.status()).as("all read: %s", read.body()).isIn(200, 202, 204);
        assertThat(db.sql("""
                        SELECT count(*) FROM notifications n JOIN users u ON u.id = n.user_id
                        WHERE u.email = 'schrijver@demo.sozpublishing.nl' AND n.read_at IS NULL
                        """).query(Integer.class).single())
                .as("nothing of this writer is unread any more").isZero();
    }
}
