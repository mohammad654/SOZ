package nl.sozpublishing.api.ids;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The rest of the second proof of the {@code ids} phase (§5.2): what leaves the server as text
 * carries no number either. Mail is made the way a visitor makes it, so the links in it are real,
 * and every export the owner can download is read column by column: a column that names a record
 * must hold a uuid.
 */
@ItTest
@DisplayName("Mail and exports carry no numeric id")
class MailAndLinksCarryNoNumberIT {

    /** A mail address of the test run itself; local mail only ever reaches the outbox table. */
    private static final String TEST_ADDRESS = "go-live-ids@demo.sozpublishing.nl";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    @Test
    @DisplayName("the links in the outbox name a record by secret or by uuid")
    void mailCarriesNoNumericLink() {
        ApiClient visitor = new ApiClient(port).primeCsrf();
        ApiClient.Response forgotten = visitor.post("/api/v1/auth/forgot",
                Map.of("email", "lezer@demo.sozpublishing.nl", "language", "en", "website", ""));
        assertThat(forgotten.status()).as("asking for a new password: %s", forgotten.body())
                .isEqualTo(202);

        ApiClient.Response signedUp = visitor.post("/api/v1/public/newsletter",
                Map.of("email", TEST_ADDRESS, "name", "Go live", "language", "en",
                        "wantsBooks", true, "consent", true, "website", ""));
        assertThat(signedUp.status()).as("signing up for the newsletter: %s", signedUp.body())
                .isIn(200, 202, 204);

        List<String> mails = db.sql("""
                        SELECT coalesce(subject, '') || ' ' || coalesce(body_text, '')
                               || ' ' || coalesce(body_html, '') AS words
                        FROM mail_outbox ORDER BY id
                        """)
                .query(String.class)
                .list();
        assertThat(mails).as("mail in the outbox after asking for a password and signing up")
                .isNotEmpty();

        List<String> wrong = new ArrayList<>();
        for (String words : mails) {
            wrong.addAll(numberedLinks(words));
        }
        NoNumericIdsInJsonIT.report("ids-mail-links.txt", wrong);
        assertThat(wrong).as("links in mail that name a record by its number").isEmpty();
    }

    @Test
    @DisplayName("every export the owner downloads")
    void exportsCarryNoNumericId() {
        ApiClient owner = new ApiClient(port).primeCsrf();
        ApiClient.Response login = owner.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"));
        assertThat(login.status()).as("the owner signs in: %s", login.body()).isEqualTo(200);

        String base = "/api/v1/owner/finance/exports/";
        List<String> exports = List.of(
                base + "sales?from=2000-01-01&to=2100-01-01",
                base + "costs?from=2000-01-01&to=2100-01-01",
                base + "royalties",
                base + "invoices",
                base + "years/2026");

        List<String> wrong = new ArrayList<>();
        for (String path : exports) {
            ApiClient.Response answer = owner.get(path);
            assertThat(answer.status()).as("%s: %s", path, answer.body()).isEqualTo(200);
            wrong.addAll(numberedColumns(path, answer.body()));
        }

        ApiClient reader = new ApiClient(port).primeCsrf();
        ApiClient.Response readerLogin = reader.post("/api/v1/auth/login",
                Map.of("email", "lezer@demo.sozpublishing.nl", "password", "demo-reader-2026"));
        assertThat(readerLogin.status()).as("the reader signs in: %s", readerLogin.body())
                .isEqualTo(200);
        ApiClient.Response own = reader.get("/api/v1/account/export");
        assertThat(own.status()).as("a reader's own data: %s", own.body()).isEqualTo(200);
        wrong.addAll(numberedLinks(own.body()));

        NoNumericIdsInJsonIT.report("ids-export-numeric.txt", wrong);
        assertThat(wrong).as("export columns or links that hold a number instead of a uuid")
                .isEmpty();
    }

    /** A link that names a record by its number, such as /writer/projects/12. */
    private static List<String> numberedLinks(String text) {
        List<String> found = new ArrayList<>();
        if (text == null) {
            return found;
        }
        Matcher matcher = NoNumericIdsInJsonIT.NUMBERED_PATH.matcher(text);
        while (matcher.find()) {
            found.add(matcher.group());
        }
        return found;
    }

    /** A csv column whose name says it is an id, with a value that is not a uuid. */
    private static List<String> numberedColumns(String where, String csv) {
        List<String> found = new ArrayList<>();
        String[] lines = csv.replace("\uFEFF", "").split("\r?\n");
        if (lines.length == 0) {
            return found;
        }
        String[] header = lines[0].split(";", -1);
        for (int row = 1; row < lines.length; row++) {
            String[] cells = lines[row].split(";", -1);
            for (int column = 0; column < header.length && column < cells.length; column++) {
                String name = header[column].replace("\"", "").trim();
                if (!NoNumericIdsInJsonIT.looksLikeId(name.replace(" ", ""))) {
                    continue;
                }
                String value = cells[column].replace("\"", "").trim();
                if (!value.isEmpty()
                        && !NoNumericIdsInJsonIT.UUID_V4.matcher(value).matches()) {
                    found.add(where + " → " + name + " = " + value);
                }
            }
        }
        found.addAll(numberedLinks(csv));
        return found;
    }
}
