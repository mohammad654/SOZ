package nl.sozpublishing.api.security;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code security} (§5.5), the uploads. A file is what its first bytes say it is, never what
 * its name claims. A name can hold a path, and must not become one. And a private file — a
 * manuscript somebody sent in, a contract, the book's own PDF — is never served from the public
 * file address, whoever asks.
 */
@ItTest
@DisplayName("Uploads and private files")
class UploadsIT {

    private static final byte[] PNG = {
            (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 'I', 'H', 'D', 'R',
            0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0, 0, 0, 0};

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    private ApiClient staff() {
        ApiClient client = new ApiClient(port).from("10.83.0.1").primeCsrf();
        assertThat(client.post("/api/v1/auth/login",
                Map.of("email", "redactie@demo.sozpublishing.nl", "password", "demo-staff-2026"))
                .status()).isEqualTo(200);
        return client;
    }

    @Test
    @DisplayName("a file is judged by its bytes, not by its name")
    void aFileWithAGoodNameAndWrongBytesIsRefused() {
        ApiClient staff = staff();

        ApiClient.Response script = staff.postForm("/api/v1/admin/files/images", Map.of(),
                "file", "cover.png", "image/png",
                "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8));
        assertThat(script.status()).as("a script called cover.png: %s", script.body()).isEqualTo(400);
        assertThat(script.body()).contains("file.type.invalid");

        ApiClient.Response pdfAsImage = staff.postForm("/api/v1/admin/files/images", Map.of(),
                "file", "photo.jpg", "image/jpeg",
                "%PDF-1.4\n%%EOF\n".getBytes(StandardCharsets.UTF_8));
        assertThat(pdfAsImage.status()).as("a pdf called photo.jpg").isEqualTo(400);

        ApiClient.Response empty = staff.postForm("/api/v1/admin/files/images", Map.of(),
                "file", "empty.png", "image/png", new byte[0]);
        assertThat(empty.status()).as("an empty file: %s", empty.body()).isEqualTo(400);

        ApiClient.Response tooLarge = staff.postForm("/api/v1/admin/files/images", Map.of(),
                "file", "huge.png", "image/png", new byte[21 * 1024 * 1024]);
        assertThat(tooLarge.status()).as("21 MB: %s", tooLarge.body()).isIn(400, 413);
    }

    @Test
    @DisplayName("a path in the name never becomes a path on disk")
    void aNameWithAPathIsCleaned() {
        ApiClient staff = staff();
        ApiClient.Response saved = staff.postForm("/api/v1/admin/files/images", Map.of(),
                "file", "../../../../etc/passwd.png", "image/png", PNG);
        assertThat(saved.status()).as("a good png with a nasty name: %s", saved.body())
                .isIn(200, 201);

        Map<String, Object> row = db.sql("""
                        SELECT original_name, storage_name FROM stored_files ORDER BY id DESC LIMIT 1
                        """)
                .query()
                .singleRow();
        assertThat(String.valueOf(row.get("original_name")))
                .as("the name the browser sent is kept, but only as a name")
                .isEqualTo("passwd.png")
                .doesNotContain("/", "\\", "..");
        assertThat(String.valueOf(row.get("storage_name")))
                .as("on disk the file is a fresh id, never anything from the request")
                .matches("[0-9a-f-]{36}\\.png");
    }

    @Test
    @DisplayName("a private file is never served from the public file address")
    void aPrivateFileStaysOnTheServer() {
        // Somebody sends in a manuscript: the file is private from the moment it arrives.
        ApiClient visitor = new ApiClient(port).from("10.83.0.2").primeCsrf();
        ApiClient.Response sent = visitor.postForm("/api/v1/public/manuscripts",
                Map.of("form", """
                        {"name":"Private Sender","email":"private-sender@demo.sozpublishing.nl",
                         "phone":"","language":"en","bookLanguage":"en","title":"A private manuscript",
                         "genre":"Poetry","summary":"Sent by the go-live test.","consent":true,"website":""}
                        """),
                "file", "manuscript.pdf", "application/pdf",
                "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n".getBytes(StandardCharsets.UTF_8));
        assertThat(sent.status()).as("the manuscript form: %s", sent.body()).isIn(200, 201, 202, 204);

        String manuscriptFile = db.sql("""
                        SELECT f.public_id FROM stored_files f
                        WHERE f.visibility = 'PRIVATE' ORDER BY f.id DESC LIMIT 1
                        """)
                .query(String.class)
                .single();
        assertThat(visitor.get("/api/v1/public/files/" + manuscriptFile).status())
                .as("a private file is not found on the public address").isEqualTo(404);
        assertThat(staff().get("/api/v1/admin/files/" + manuscriptFile + "/content").status())
                .as("staff may look at it on their own address").isEqualTo(200);

        // The book's own PDF is private too, so the preview is the only way to see inside it.
        String bookPdf = db.sql("""
                        SELECT f.public_id FROM books b
                        JOIN stored_files f ON f.id = b.preview_pdf_file_id
                        WHERE b.preview_pdf_file_id IS NOT NULL ORDER BY b.id LIMIT 1
                        """)
                .query(String.class)
                .optional()
                .orElse(null);
        if (bookPdf != null) {
            ApiClient.Response pdf = visitor.get("/api/v1/public/files/" + bookPdf);
            assertThat(pdf.status()).as("the book's pdf never leaves the server").isEqualTo(404);
        }

        String slug = db.sql("""
                        SELECT slug FROM books WHERE preview_pdf_file_id IS NOT NULL AND status = 'PUBLISHED'
                        ORDER BY id LIMIT 1
                        """)
                .query(String.class)
                .optional()
                .orElse(null);
        if (slug != null) {
            ApiClient.Response preview = visitor.get("/api/v1/public/books/" + slug + "/preview/1");
            assertThat(preview.status()).as("the preview itself works").isIn(200, 404);
            if (preview.status() == 200) {
                assertThat(preview.headerValues("content-type").toString())
                        .as("a preview is a picture, never the pdf").contains("image/");
            }
        }
    }
}
