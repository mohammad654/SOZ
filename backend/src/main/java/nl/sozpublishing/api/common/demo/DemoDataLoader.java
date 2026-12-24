package nl.sozpublishing.api.common.demo;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.storage.FileStorage;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Demo data (D-14) lives in its own folder with its own switch, and is loaded after the
 * migrations when {@code soz.demo-data} is true. It is never part of a production database: the
 * prod profile refuses to start with the switch on. Loading twice changes nothing.
 */
@Component
public class DemoDataLoader {

    private static final Logger log = LoggerFactory.getLogger(DemoDataLoader.class);
    /** Every demo address ends in this; nothing that ends in it is ever removed by a job. */
    public static final String DEMO_DOMAIN = "@demo.sozpublishing.nl";

    private static final String MARKER_EMAIL = "eigenaar" + DEMO_DOMAIN;

    /** The demo sign-ins. Local, invented accounts; the real owner comes from the environment. */
    private static final Map<String, String> DEMO_PASSWORDS = new LinkedHashMap<>(Map.of(
            "eigenaar@demo.sozpublishing.nl", "demo-owner-2026",
            "redactie@demo.sozpublishing.nl", "demo-staff-2026",
            "schrijver@demo.sozpublishing.nl", "demo-writer-2026",
            "lezer@demo.sozpublishing.nl", "demo-reader-2026"));

    private final SozProperties properties;
    private final DataSource dataSource;
    private final JdbcClient db;
    private final PasswordEncoder passwordEncoder;
    private final FileStorage fileStorage;

    public DemoDataLoader(SozProperties properties, DataSource dataSource, JdbcClient db,
                          PasswordEncoder passwordEncoder, FileStorage fileStorage) {
        this.properties = properties;
        this.dataSource = dataSource;
        this.db = db;
        this.passwordEncoder = passwordEncoder;
        this.fileStorage = fileStorage;
    }

    // Before OwnerBootstrap (@Order(10)): the demo rows carry fixed ids, so they need an empty
    // table. An owner made from the environment would take id 1 and the load would collide.
    @EventListener(ApplicationReadyEvent.class)
    @Order(5)
    @Transactional
    public void loadWhenAsked() {
        if (!properties.demoData()) {
            return;
        }
        Boolean alreadyLoaded = db.sql("SELECT EXISTS (SELECT 1 FROM users WHERE lower(email) = :email)")
                .param("email", MARKER_EMAIL)
                .query(Boolean.class)
                .single();
        if (Boolean.TRUE.equals(alreadyLoaded)) {
            log.info("Demo data is already present; nothing loaded");
            return;
        }
        Boolean anyUser = db.sql("SELECT EXISTS (SELECT 1 FROM users)").query(Boolean.class).single();
        if (Boolean.TRUE.equals(anyUser)) {
            log.warn("This database already holds accounts, so the demo data was not loaded: "
                    + "it carries fixed ids and belongs in an empty database only.");
            return;
        }
        try (Connection connection = dataSource.getConnection()) {
            ScriptUtils.executeSqlScript(connection, new ClassPathResource("db/demo/demo-data.sql"));
        } catch (Exception e) {
            throw new IllegalStateException("Could not load the demo data", e);
        }
        setDemoPasswords();
        addDemoDocuments();
        log.info("Demo data loaded: 8 books, 5 authors, 4 projects and the worked example of §9. "
                + "Everything in it is invented.");
    }

    private void setDemoPasswords() {
        DEMO_PASSWORDS.forEach((email, password) -> db
                .sql("UPDATE users SET password_hash = :hash WHERE lower(email) = :email")
                .param("hash", passwordEncoder.encode(password))
                .param("email", email)
                .update());
    }

    /**
     * Two documents with real bytes, so the writer portal and the admin have something to open.
     */
    private void addDemoDocuments() {
        long contract = storeDemoPdf("demo-uitgeefovereenkomst.pdf",
                "Demo publishing agreement - Soz Publishing",
                "This document is demonstration content. It is not a real agreement.");
        long proof = storeDemoPdf("demo-drukproef.pdf",
                "Demo proof - Bira Ciye",
                "This document is demonstration content. It is not a real proof.");

        db.sql("""
                        INSERT INTO documents (project_id, author_id, file_id, title, kind, visible_to_author, created_by)
                        VALUES (1, 1, :file, 'Uitgeefovereenkomst (demo)', 'CONTRACT', true, 2)
                        """)
                .param("file", contract)
                .update();
        db.sql("""
                        INSERT INTO documents (project_id, author_id, file_id, title, kind, visible_to_author, created_by)
                        VALUES (3, 1, :file, 'Drukproef (demo)', 'PROOF', true, 2)
                        """)
                .param("file", proof)
                .update();
    }

    private long storeDemoPdf(String originalName, String title, String line) {
        try {
            byte[] pdf = makePdf(title, line);
            String storageName = UUID.randomUUID() + ".pdf";
            Path target = fileStorage.pathOf(storageName);
            Files.createDirectories(target.getParent());
            Files.write(target, pdf);
            return db.sql("""
                            INSERT INTO stored_files (storage_name, original_name, content_type, size_bytes,
                                                      visibility, uploaded_by)
                            VALUES (:name, :original, 'application/pdf', :size, 'PRIVATE', 2)
                            RETURNING id
                            """)
                    .param("name", storageName)
                    .param("original", originalName)
                    .param("size", (long) pdf.length)
                    .query(Long.class)
                    .single();
        } catch (Exception e) {
            throw new IllegalStateException("Could not write a demo document", e);
        }
    }

    private byte[] makePdf(String title, String line) throws Exception {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            document.addPage(page);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                content.beginText();
                content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 16);
                content.newLineAtOffset(60, 740);
                content.showText(title);
                content.endText();
                content.beginText();
                content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 11);
                content.newLineAtOffset(60, 710);
                content.showText(line);
                content.endText();
            }
            document.save(out);
            return out.toByteArray();
        }
    }
}
