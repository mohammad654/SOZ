package nl.sozpublishing.api.email;

import nl.sozpublishing.api.common.mail.OutboxSender;
import nl.sozpublishing.api.common.privacy.RetentionJob;
import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItDatabaseConfig;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code email} (§5.4): a mail that really leaves the application. The mail server is a few
 * lines of this test listening on a port of its own, so nothing reaches the outside world (§2.2).
 * It proves the whole road — outbox, SMTP, one recipient — and that the words of a sent mail are
 * blanked afterwards, because a reset mail carries a one-time link.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "soz.mail.enabled=true",
        "spring.mail.host=127.0.0.1",
        "spring.mail.properties.mail.smtp.auth=false",
        "spring.mail.properties.mail.smtp.starttls.enable=false"
})
@ActiveProfiles("it")
@Import(ItDatabaseConfig.class)
@DisplayName("A mail that really goes out")
class MailReallySentIT {

    private static final SmtpSink SINK = SmtpSink.start();

    @DynamicPropertySource
    static void mailServer(DynamicPropertyRegistry registry) {
        registry.add("spring.mail.port", SINK::port);
    }

    @AfterAll
    static void stopTheMailServer() {
        SINK.stop();
    }

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    @Autowired
    private OutboxSender sender;

    @Autowired
    private RetentionJob retention;

    @Test
    @DisplayName("reaches one recipient and leaves no link behind in the table")
    void aSentMailReachesOneRecipientAndItsWordsAreBlanked() throws InterruptedException {
        String reader = "lezer@demo.sozpublishing.nl";
        ApiClient visitor = new ApiClient(port).from("10.72.0.1").primeCsrf();
        assertThat(visitor.post("/api/v1/auth/forgot",
                Map.of("email", reader, "language", "en", "website", "")).status()).isIn(200, 202, 204);

        Long id = db.sql("""
                        SELECT id FROM mail_outbox WHERE to_address = :email AND template = 'reset-password'
                        ORDER BY id DESC LIMIT 1
                        """)
                .param("email", reader)
                .query(Long.class)
                .single();
        assertThat(textOf(id)).as("the waiting mail holds its one-time link").contains("token=");

        sender.sendPending();
        for (int waited = 0; SINK.mails().isEmpty() && waited < 50; waited++) {
            Thread.sleep(100);
        }

        List<SmtpSink.Mail> delivered = SINK.mails();
        assertThat(delivered).as("what the mail server was given").isNotEmpty();
        SmtpSink.Mail mail = delivered.stream()
                .filter(one -> one.data().contains("token="))
                .findFirst()
                .orElseThrow(() -> new AssertionError("no reset mail arrived"));
        assertThat(mail.recipients()).as("one recipient, nobody else").containsExactly(reader);
        assertThat(mail.data()).as("the link in the mail points at the site")
                .contains("http://localhost:4300");

        assertThat(db.sql("SELECT sent_at FROM mail_outbox WHERE id = :id").param("id", id)
                .query(java.time.Instant.class).optional()).as("it is written down as sent").isPresent();
        assertThat(textOf(id)).as("the words of a sent mail are gone, so the link is not lying around")
                .isEmpty();
        assertThat(db.sql("SELECT to_address || ' ' || subject FROM mail_outbox WHERE id = :id")
                .param("id", id).query(String.class).single())
                .as("who got what still shows on the admin screen").contains(reader);
    }

    @Test
    @DisplayName("is cleared away once it is long past, while a stuck one stays")
    void oldSentMailIsRemovedAndAStuckOneIsKept() {
        long old = insert("old@demo.sozpublishing.nl", "Long ago", "now() - make_interval(days => 200)");
        long stuck = insert("stuck@demo.sozpublishing.nl", "Still waiting", null);

        retention.removeWhatMayGo();

        assertThat(exists(old)).as("a mail sent 200 days ago is gone").isFalse();
        assertThat(exists(stuck)).as("a mail that never went out stays").isTrue();
    }

    private long insert(String to, String subject, String sentAt) {
        return db.sql("""
                        INSERT INTO mail_outbox (to_address, subject, body_text, language, template,
                                                 attempts, created_at, sent_at)
                        VALUES (:to, :subject, '', 'en', 'contact-received', 1,
                                now() - make_interval(days => 200), %s)
                        RETURNING id
                        """.formatted(sentAt == null ? "NULL" : sentAt))
                .param("to", to)
                .param("subject", subject)
                .query(Long.class)
                .single();
    }

    private boolean exists(long id) {
        return db.sql("SELECT count(*) FROM mail_outbox WHERE id = :id").param("id", id)
                .query(Integer.class).single() == 1;
    }

    private String textOf(long id) {
        return db.sql("SELECT body_text FROM mail_outbox WHERE id = :id").param("id", id)
                .query(String.class).single();
    }

    /** A mail server that says yes to everything and keeps what it was given. */
    private static final class SmtpSink implements Runnable {

        private final ServerSocket socket;
        private final List<Mail> mails = new CopyOnWriteArrayList<>();
        private volatile boolean running = true;

        private SmtpSink(ServerSocket socket) {
            this.socket = socket;
        }

        static SmtpSink start() {
            try {
                SmtpSink sink = new SmtpSink(new ServerSocket(0, 10, java.net.InetAddress.getByName("127.0.0.1")));
                Thread thread = new Thread(sink, "smtp-sink");
                thread.setDaemon(true);
                thread.start();
                return sink;
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }

        int port() {
            return socket.getLocalPort();
        }

        List<Mail> mails() {
            return List.copyOf(mails);
        }

        void stop() {
            running = false;
            try {
                socket.close();
            } catch (IOException ignored) {
                // Closing a closed socket is no news.
            }
        }

        @Override
        public void run() {
            while (running) {
                try (Socket client = socket.accept()) {
                    speak(client);
                } catch (IOException e) {
                    if (running) {
                        throw new UncheckedIOException(e);
                    }
                }
            }
        }

        private void speak(Socket client) throws IOException {
            BufferedReader in = new BufferedReader(
                    new InputStreamReader(client.getInputStream(), StandardCharsets.UTF_8));
            OutputStream out = client.getOutputStream();
            say(out, "220 sink SMTP");
            List<String> recipients = new ArrayList<>();
            StringBuilder data = new StringBuilder();
            String line;
            while ((line = in.readLine()) != null) {
                String word = line.toUpperCase(java.util.Locale.ROOT);
                if (word.startsWith("EHLO") || word.startsWith("HELO")) {
                    say(out, "250-sink\r\n250 HELP");
                } else if (word.startsWith("MAIL FROM")) {
                    say(out, "250 OK");
                } else if (word.startsWith("RCPT TO")) {
                    recipients.add(line.substring(line.indexOf('<') + 1, line.lastIndexOf('>')));
                    say(out, "250 OK");
                } else if (word.startsWith("DATA")) {
                    say(out, "354 Go ahead");
                    String body;
                    while ((body = in.readLine()) != null && !".".equals(body)) {
                        data.append(body).append('\n');
                    }
                    mails.add(new Mail(List.copyOf(recipients), data.toString()));
                    say(out, "250 OK queued");
                } else if (word.startsWith("QUIT")) {
                    say(out, "221 Bye");
                    return;
                } else {
                    say(out, "250 OK");
                }
            }
        }

        private void say(OutputStream out, String words) throws IOException {
            out.write((words + "\r\n").getBytes(StandardCharsets.UTF_8));
            out.flush();
        }

        record Mail(List<String> recipients, String data) {
        }
    }
}
