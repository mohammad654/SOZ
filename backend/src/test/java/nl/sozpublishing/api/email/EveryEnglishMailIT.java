package nl.sozpublishing.api.email;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code email} (§5.4). Mail never leaves this machine: {@code soz.mail.enabled} is false in
 * the test profile, so every mail stays in {@code mail_outbox}, which is where this test reads it.
 * The mark "sent" would prove nothing with mail switched off, so nothing here looks at it.
 *
 * <p>Every English mail is made the way the site makes it, by using the real forms and screens, and
 * then read: the right person, the right subject, no placeholder left over, a link to the site
 * itself, and one mail per thing that happened.
 */
@ItTest
@DisplayName("Every English mail")
class EveryEnglishMailIT {

    /** The site as the test profile knows it; every link in a mail must start with this. */
    private static final String SITE = "http://localhost:4300";

    /** The mails that only a payment can make; §2.8 keeps payments out of this run. */
    private static final Set<String> ONLY_A_PAYMENT_MAKES = Set.of(
            "order-placed", "order-paid", "order-notice", "order-cancelled", "order-refunded");

    /** A placeholder that nothing filled in, such as {name}. */
    private static final Pattern EMPTY_PLACEHOLDER = Pattern.compile("\\{[a-zA-Z]+}");
    private static final Pattern LINK = Pattern.compile("https?://\\S+");
    private static final Pattern TOKEN_IN_LINK = Pattern.compile("token=([A-Za-z0-9_-]+)");

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    private ApiClient visitor(String ip) {
        return new ApiClient(port).from(ip).primeCsrf();
    }

    private ApiClient signedIn(String ip, String email, String password) {
        ApiClient client = visitor(ip);
        ApiClient.Response login = client.post("/api/v1/auth/login",
                Map.of("email", email, "password", password));
        assertThat(login.status()).as("%s signs in: %s", email, login.body()).isEqualTo(200);
        return client;
    }

    private String uuid(String sql, Map<String, Object> params) {
        var query = db.sql(sql);
        for (Map.Entry<String, Object> param : params.entrySet()) {
            query = query.param(param.getKey(), param.getValue());
        }
        return query.query(String.class).single();
    }

    @Test
    @DisplayName("is made by a real action, reaches the right person and holds no empty placeholder")
    void everyEnglishMailIsWholeAndGoesToTheRightPerson() throws IOException {
        Map<String, String> expectedRecipient = new LinkedHashMap<>();
        // Other tests share the outbox, so only what is made from here on is read back.
        long after = lastMailId();

        // ---- the account mails
        String reader = "mail-reader@demo.sozpublishing.nl";
        Map<String, Object> register = new HashMap<>(Map.of(
                "email", reader, "password", "een-goed-wachtwoord", "firstName", "Mail",
                "role", "READER", "language", "en", "acceptedTerms", true, "website", ""));
        assertThat(visitor("10.70.0.1").post("/api/v1/auth/register", register).status())
                .isIn(200, 201, 202, 204);
        expectedRecipient.put("verify-email", reader);

        assertThat(visitor("10.70.0.2").post("/api/v1/auth/register", register).status())
                .isIn(200, 201, 202, 204);
        expectedRecipient.put("register-existing", reader);

        String verifyToken = tokenOf(reader, "verify-email");
        assertThat(visitor("10.70.0.3").post("/api/v1/auth/verify", Map.of("token", verifyToken)).status())
                .as("the link from the mail works").isIn(200, 202, 204);

        assertThat(visitor("10.70.0.4").post("/api/v1/auth/forgot",
                Map.of("email", reader, "language", "en", "website", "")).status()).isIn(200, 202, 204);
        expectedRecipient.put("reset-password", reader);
        String resetToken = tokenOf(reader, "reset-password");
        assertThat(visitor("10.70.0.5").post("/api/v1/auth/reset",
                Map.of("token", resetToken, "password", "een-nieuw-wachtwoord")).status())
                .as("the reset link from the mail works").isIn(200, 202, 204);

        // ---- the contact form, with a line break and html in the name and the message
        String writer = "mail-contact@demo.sozpublishing.nl";
        ApiClient.Response contact = visitor("10.70.1.1").post("/api/v1/public/contact", Map.of(
                "name", "Mail\r\nBcc: stranger@example.com <script>alert(1)</script>",
                "email", writer,
                "phone", "+31 6 00000000",
                "subject", "A question <b>about</b> a book",
                "message", "First line\r\nBcc: stranger@example.com\r\n<script>alert(2)</script>",
                "kind", "GENERAL",
                "language", "en",
                "website", ""));
        assertThat(contact.status()).as("the contact form: %s", contact.body()).isIn(200, 202, 204);
        expectedRecipient.put("contact-received", writer);
        expectedRecipient.put("contact-notice", null);

        // ---- the manuscript form, with its file
        String sender = "mail-manuscript@demo.sozpublishing.nl";
        ApiClient.Response manuscript = visitor("10.70.2.1").postForm("/api/v1/public/manuscripts",
                Map.of("form", """
                        {"name":"Mail Sender","email":"%s","phone":"","language":"en",
                         "bookLanguage":"en","title":"A manuscript for the mail test","genre":"Poetry",
                         "summary":"Sent by the go-live test.","consent":true,"website":""}
                        """.formatted(sender)),
                "file", "manuscript.pdf", "application/pdf",
                "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n".getBytes(StandardCharsets.UTF_8));
        assertThat(manuscript.status()).as("the manuscript form: %s", manuscript.body())
                .isIn(200, 201, 202, 204);
        expectedRecipient.put("manuscript-received", sender);
        expectedRecipient.put("manuscript-notice", null);

        // ---- the newsletter: sign up, confirm, and stop again
        String subscriber = "mail-newsletter@demo.sozpublishing.nl";
        assertThat(visitor("10.70.3.1").post("/api/v1/public/newsletter", Map.of(
                "email", subscriber, "name", "Mail Reader", "language", "en",
                "wantsBooks", true, "consent", true, "website", "")).status()).isIn(200, 202, 204);
        expectedRecipient.put("newsletter-confirm", subscriber);
        String confirmToken = tokenOf(subscriber, "newsletter-confirm");
        assertThat(visitor("10.70.3.2").post("/api/v1/public/newsletter/confirm",
                Map.of("token", confirmToken)).status())
                .as("the confirm link from the mail works").isIn(200, 202, 204);
        assertThat(visitor("10.70.3.3").post("/api/v1/public/newsletter/unsubscribe",
                Map.of("token", confirmToken)).status())
                .as("a used confirm link is no unsubscribe link").isEqualTo(400);
        // The link that stops the newsletter only comes with a campaign, so one goes out below.

        // ---- the quotation
        String buyer = "mail-quote@demo.sozpublishing.nl";
        String book = uuid("""
                SELECT public_id FROM books WHERE status = 'PUBLISHED' AND stock > 0
                ORDER BY id LIMIT 1
                """, Map.of());
        ApiClient.Response quote = visitor("10.70.4.1").post("/api/v1/public/quotes", Map.of(
                "items", List.of(Map.of("bookId", book, "quantity", 1)),
                "email", buyer, "firstName", "Mail", "lastName", "Buyer",
                "addressLine1", "Teststraat 1", "postalCode", "1011AA", "city", "Amsterdam",
                "country", "NL", "language", "en", "website", ""));
        assertThat(quote.status()).as("a quotation: %s", quote.body()).isIn(200, 201, 202);
        expectedRecipient.put("order-quote", buyer);

        // ---- staff and the writer portal
        ApiClient staff = signedIn("10.70.5.1", "redactie@demo.sozpublishing.nl", "demo-staff-2026");
        String approval = uuid("""
                SELECT p.public_id FROM projects p JOIN authors a ON a.id = p.author_id
                WHERE p.phase = 'AUTHOR_APPROVAL' AND a.user_id IS NOT NULL LIMIT 1
                """, Map.of());
        ApiClient portal = signedIn("10.70.5.2", "schrijver@demo.sozpublishing.nl", "demo-writer-2026");
        ApiClient.Response changes = portal.post("/api/v1/writer/projects/" + approval + "/decision",
                Map.of("approve", false, "comment", "Page 12 has the wrong name."));
        assertThat(changes.status()).as("the writer asks for changes: %s", changes.body())
                .isIn(200, 202, 204);
        expectedRecipient.put("project-changes", null);
        expectedRecipient.put("project-changes-notice", null);

        // A decision leaves the project in AUTHOR_APPROVAL, so the writer can look again and agree.
        ApiClient.Response approved = portal.post("/api/v1/writer/projects/" + approval + "/decision",
                Map.of("approve", true, "comment", "Looks good to me now."));
        assertThat(approved.status()).as("the writer approves: %s", approved.body()).isIn(200, 202, 204);
        expectedRecipient.put("project-approved", null);
        expectedRecipient.put("project-approved-notice", null);

        ApiClient.Response moved = staff.post("/api/v1/admin/projects/" + approval + "/phase",
                Map.of("phase", "PRINTING", "note", "The printer has it now.", "override", false));
        assertThat(moved.status()).as("a new phase: %s", moved.body()).isIn(200, 202, 204);
        expectedRecipient.put("project-phase", null);

        // ---- a manuscript accepted and one declined
        String accepted = uuid("SELECT public_id FROM manuscripts WHERE status = 'RECEIVED' ORDER BY id LIMIT 1",
                Map.of());
        String acceptedTo = uuid("SELECT email FROM manuscripts WHERE public_id = CAST(:id AS uuid)",
                Map.of("id", accepted));
        ApiClient.Response yes = staff.post("/api/v1/admin/manuscripts/" + accepted + "/decision",
                Map.of("status", "ACCEPTED", "note", "We would like to go on.", "createProject", false));
        assertThat(yes.status()).as("accepting a manuscript: %s", yes.body()).isIn(200, 202, 204);
        expectedRecipient.put("manuscript-accepted", acceptedTo);

        String declined = uuid("SELECT public_id FROM manuscripts WHERE status = 'IN_REVIEW' ORDER BY id LIMIT 1",
                Map.of());
        String declinedTo = uuid("SELECT email FROM manuscripts WHERE public_id = CAST(:id AS uuid)",
                Map.of("id", declined));
        ApiClient.Response no = staff.post("/api/v1/admin/manuscripts/" + declined + "/decision",
                Map.of("status", "DECLINED", "note", "It does not fit our list.", "createProject", false));
        assertThat(no.status()).as("declining a manuscript: %s", no.body()).isIn(200, 202, 204);
        expectedRecipient.put("manuscript-declined", declinedTo);

        // ---- an order that goes out, and a withdrawal
        String packed = uuid("SELECT public_id FROM orders WHERE status = 'PACKED' ORDER BY id LIMIT 1",
                Map.of());
        String packedTo = uuid("SELECT email FROM orders WHERE public_id = CAST(:id AS uuid)",
                Map.of("id", packed));
        assertThat(staff.post("/api/v1/admin/orders/" + packed + "/tracking",
                Map.of("carrier", "PostNL", "trackingCode", "3STEST1234567")).status()).isIn(200, 202, 204);
        ApiClient.Response shipped = staff.post("/api/v1/admin/orders/" + packed + "/status",
                Map.of("status", "SHIPPED"));
        assertThat(shipped.status()).as("the parcel goes out: %s", shipped.body()).isIn(200, 202, 204);
        expectedRecipient.put("order-shipped", packedTo);

        // A paid parcel that is not delivered yet is inside the withdrawal period.
        Map<String, Object> delivered = db.sql("""
                        SELECT o.number, o.email FROM orders o
                        WHERE o.status = 'PAID' AND o.paid_at IS NOT NULL
                          AND NOT EXISTS (SELECT 1 FROM withdrawals w WHERE w.order_id = o.id)
                        ORDER BY o.id LIMIT 1
                        """)
                .query()
                .singleRow();
        ApiClient.Response withdrawn = visitor("10.70.6.1").post("/api/v1/public/withdrawals", Map.of(
                "orderNumber", delivered.get("number"),
                "email", delivered.get("email"),
                "reason", "It does not suit me.",
                "confirmed", true));
        assertThat(withdrawn.status()).as("a withdrawal: %s", withdrawn.body()).isIn(200, 201, 202, 204);
        expectedRecipient.put("withdrawal", (String) delivered.get("email"));
        expectedRecipient.put("withdrawal-notice", null);

        // ---- a campaign, and the one click in it that stops the newsletter
        ApiClient.Response made = staff.post("/api/v1/admin/campaigns", Map.of(
                "subject", Map.of("en", "New books this month"),
                "body", Map.of("en", "Three new books are out."),
                "interest", "BOOKS"));
        assertThat(made.status()).as("a campaign: %s", made.body()).isIn(200, 201, 202);
        String campaign = uuid("SELECT public_id FROM campaigns WHERE status = 'DRAFT' ORDER BY id DESC LIMIT 1",
                Map.of());
        ApiClient.Response sent = staff.post("/api/v1/admin/campaigns/" + campaign + "/send", Map.of());
        assertThat(sent.status()).as("the campaign goes out: %s", sent.body()).isIn(200, 202, 204);
        String goodbyeToken = tokenOf(subscriber, "campaign");
        assertThat(visitor("10.70.3.4").post("/api/v1/public/newsletter/unsubscribe",
                Map.of("token", goodbyeToken)).status())
                .as("the stop link from the campaign works").isIn(200, 202, 204);
        expectedRecipient.put("newsletter-goodbye", subscriber);

        // ---------------------------------------------------------------- read what was made
        List<Map<String, Object>> mails = db.sql("""
                        SELECT template, to_address, subject, body_text, body_html, language
                        FROM mail_outbox WHERE id > :after ORDER BY id
                        """)
                .param("after", after)
                .query()
                .listOfRows();
        assertThat(mails).as("mail in the outbox").isNotEmpty();

        Properties english = new Properties();
        try (InputStream in = getClass().getClassLoader()
                .getResourceAsStream("mail/messages_en.properties")) {
            english.load(new java.io.InputStreamReader(java.util.Objects.requireNonNull(in),
                    StandardCharsets.UTF_8));
        }

        List<String> wrong = new ArrayList<>();
        Map<String, Integer> counted = new LinkedHashMap<>();
        for (Map<String, Object> mail : mails) {
            String template = (String) mail.get("template");
            String to = (String) mail.get("to_address");
            String subject = String.valueOf(mail.get("subject"));
            String body = String.valueOf(mail.get("body_text"));
            String where = template + " to " + to;
            counted.merge(template, 1, Integer::sum);

            if (to == null || to.isBlank() || to.contains("\n") || to.contains("\r")
                    || to.contains(",") || to.contains(";")) {
                wrong.add(where + ": more than one recipient, or a line break in the address");
            }
            if (subject.contains("\n") || subject.contains("\r")) {
                wrong.add(where + ": a line break in the subject");
            }
            if (EMPTY_PLACEHOLDER.matcher(subject).find()) {
                wrong.add(where + ": a placeholder left in the subject: " + subject);
            }
            if (EMPTY_PLACEHOLDER.matcher(body).find()) {
                Matcher left = EMPTY_PLACEHOLDER.matcher(body);
                left.find();
                wrong.add(where + ": a placeholder left in the body: " + left.group());
            }
            if (mail.get("body_html") != null) {
                wrong.add(where + ": mail is plain text, so no html belongs in it");
            }
            Matcher links = LINK.matcher(body);
            while (links.find()) {
                if (!links.group().startsWith(SITE)) {
                    wrong.add(where + ": a link away from the site: " + links.group());
                }
            }
            String expected = expectedRecipient.get(template);
            if (expectedRecipient.containsKey(template) && expected != null
                    && !expected.equalsIgnoreCase(to)) {
                wrong.add(where + ": should have gone to " + expected);
            }
            if ("en".equals(mail.get("language")) && english.containsKey("mail." + template + ".subject")) {
                String pattern = english.getProperty("mail." + template + ".subject")
                        .replaceAll("\\{[a-zA-Z]+}", "");
                String[] parts = pattern.split("\\s+");
                if (parts.length > 2 && !subject.contains(parts[0] + " " + parts[1])) {
                    wrong.add(where + ": the subject is not the English one: " + subject);
                }
            }
        }

        // Every English mail the site can make without a payment was made by this test.
        List<String> missing = english.stringPropertyNames().stream()
                .filter(key -> key.endsWith(".subject"))
                .map(key -> key.substring("mail.".length(), key.length() - ".subject".length()))
                .filter(template -> !ONLY_A_PAYMENT_MAKES.contains(template))
                .filter(template -> !counted.containsKey(template))
                .sorted()
                .toList();

        List<String> report = new ArrayList<>();
        counted.forEach((template, count) -> report.add(count + "x " + template));
        report.add("-- missing: " + missing);
        report.addAll(wrong);
        report(report);

        assertThat(missing).as("every English mail but the payment ones was made").isEmpty();
        assertThat(wrong).as("what is wrong with the mail that was made; "
                + "the whole list is in go-live/logs/mail-templates.txt").isEmpty();

        // Sent once only: one action makes one mail per person.
        assertThat(counted.get("verify-email")).as("one confirm mail for one registration").isEqualTo(1);
        assertThat(counted.get("order-shipped")).as("one shipping mail for one parcel").isEqualTo(1);
        assertThat(counted.get("withdrawal")).as("one withdrawal mail").isEqualTo(1);
    }

    @Test
    @DisplayName("takes no extra recipient and no live html from a form")
    void aFormCannotSmuggleARecipientOrHtmlIntoAMail() {
        String sender = "mail-injection@demo.sozpublishing.nl";
        long after = lastMailId();
        ApiClient.Response sent = visitor("10.70.9.1").post("/api/v1/public/contact", Map.of(
                "name", "Nosy\r\nBcc: stranger@example.com\nTo: other@example.com <img src=x onerror=alert(1)>",
                "email", sender,
                "phone", "",
                "subject", "Hello\r\nBcc: stranger@example.com",
                "message", "Line one\r\n.\r\nBcc: stranger@example.com\r\n<script>alert(1)</script>",
                "kind", "GENERAL",
                "language", "en",
                "website", ""));
        assertThat(sent.status()).as("the contact form: %s", sent.body()).isIn(200, 202, 204);

        List<Map<String, Object>> mails = db.sql("""
                        SELECT to_address, subject, body_text, body_html FROM mail_outbox
                        WHERE template IN ('contact-received', 'contact-notice')
                        ORDER BY id DESC LIMIT 2
                        """)
                .query()
                .listOfRows();
        assertThat(mails).as("the two mails of one contact form").hasSize(2);
        for (Map<String, Object> mail : mails) {
            String to = (String) mail.get("to_address");
            assertThat(to).as("one address, and nobody smuggled in")
                    .doesNotContain("\n", "\r", ",", ";", "stranger@example.com", "other@example.com");
            assertThat(String.valueOf(mail.get("subject"))).as("no line break in the subject")
                    .doesNotContain("\n", "\r");
            assertThat(mail.get("body_html")).as("mail is plain text, so the html cannot run").isNull();
        }

        assertThat(db.sql("SELECT count(*) FROM mail_outbox WHERE id > :after AND to_address ILIKE :bad")
                .param("after", after)
                .param("bad", "%example.com%")
                .query(Integer.class)
                .single())
                .as("no mail at all to an address from the form's words").isZero();
    }

    /** Keeps the whole list where it can be read; AssertJ shortens a long one. */
    private void report(List<String> lines) throws IOException {
        java.nio.file.Path file = java.nio.file.Path.of("..", "go-live", "logs", "mail-templates.txt");
        java.nio.file.Files.createDirectories(file.getParent());
        java.nio.file.Files.write(file, lines);
    }

    private long lastMailId() {
        return db.sql("SELECT coalesce(max(id), 0) FROM mail_outbox").query(Long.class).single();
    }

    private String tokenOf(String email, String template) {
        String body = db.sql("""
                        SELECT body_text FROM mail_outbox
                        WHERE to_address = :email AND template = :template
                        ORDER BY id DESC LIMIT 1
                        """)
                .param("email", email.toLowerCase())
                .param("template", template)
                .query(String.class)
                .single();
        Matcher matcher = TOKEN_IN_LINK.matcher(body);
        assertThat(matcher.find()).as("a link in the %s mail: %s", template, body).isTrue();
        return matcher.group(1);
    }
}
