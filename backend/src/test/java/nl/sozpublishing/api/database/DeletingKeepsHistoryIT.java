package nl.sozpublishing.api.database;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code database} (§5.6): what a delete does. A book or an author that money has moved for
 * cannot be removed, because the books of account must still be right years later. The rule lives
 * in the database itself as well: nothing that carries money may be taken away by a cascade.
 */
@ItTest
@DisplayName("Deleting never takes the books of account with it")
class DeletingKeepsHistoryIT {

    /** Tables that are the books of account: a row here may never go because a parent went. */
    private static final List<String> MONEY_TABLES = List.of(
            "sales", "agreements", "royalty_payouts", "invoices", "invoice_lines", "costs",
            "payments", "stock_movements");

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcClient db;

    /** Removing a book or an author is the owner's to do, not staff's. */
    private ApiClient owner() {
        ApiClient client = new ApiClient(port).from("10.87.0.1").primeCsrf();
        assertThat(client.post("/api/v1/auth/login",
                Map.of("email", "eigenaar@demo.sozpublishing.nl", "password", "demo-owner-2026"))
                .status()).isEqualTo(200);
        return client;
    }

    @Test
    @DisplayName("a book that was sold stays, and the sales stay with it")
    void aBookThatWasSoldCannotBeRemoved() {
        Map<String, Object> book = db.sql("""
                        SELECT b.id, b.public_id FROM books b
                        WHERE EXISTS (SELECT 1 FROM sales s WHERE s.book_id = b.id)
                        ORDER BY b.id LIMIT 1
                        """)
                .query()
                .singleRow();
        long bookId = (long) book.get("id");
        int salesBefore = count("SELECT count(*) FROM sales WHERE book_id = " + bookId);
        assertThat(salesBefore).as("this book really was sold").isPositive();

        ApiClient.Response refused = owner().delete("/api/v1/admin/books/" + book.get("public_id"));
        assertThat(refused.status()).as("the book is not simply removed: %s", refused.body())
                .isIn(400, 409, 422);
        assertThat(count("SELECT count(*) FROM books WHERE id = " + bookId))
                .as("the book is still there").isOne();
        assertThat(count("SELECT count(*) FROM sales WHERE book_id = " + bookId))
                .as("and so is every sale of it").isEqualTo(salesBefore);
    }

    @Test
    @DisplayName("an author with an agreement stays, and the agreement with them")
    void anAuthorWithAnAgreementCannotBeRemoved() {
        Map<String, Object> author = db.sql("""
                        SELECT a.id, a.public_id FROM authors a
                        WHERE EXISTS (SELECT 1 FROM agreements g WHERE g.author_id = a.id)
                        ORDER BY a.id LIMIT 1
                        """)
                .query()
                .singleRow();
        long authorId = (long) author.get("id");
        int agreementsBefore = count("SELECT count(*) FROM agreements WHERE author_id = " + authorId);

        ApiClient.Response refused = owner().delete("/api/v1/admin/authors/" + author.get("public_id"));
        assertThat(refused.status()).as("the author is not simply removed: %s", refused.body())
                .isIn(400, 409, 422);
        assertThat(count("SELECT count(*) FROM authors WHERE id = " + authorId)).isOne();
        assertThat(count("SELECT count(*) FROM agreements WHERE author_id = " + authorId))
                .isEqualTo(agreementsBefore);
    }

    @Test
    @DisplayName("and the database itself lets no cascade near the money")
    void noCascadeReachesTheMoney() {
        List<String> cascades = db.sql("""
                        SELECT child.relname || '.' || pg_get_constraintdef(c.oid)
                        FROM pg_constraint c
                        JOIN pg_class child ON child.oid = c.conrelid
                        WHERE c.contype = 'f'
                          AND child.relname = ANY (:tables)
                          AND c.confdeltype = 'c'
                        ORDER BY 1
                        """)
                .param("tables", MONEY_TABLES.toArray(new String[0]))
                .query(String.class)
                .list();
        // Two cascades are right, and V15 says why: the lines are the invoice itself, and an
        // order that was never paid is cleared away whole by the retention job.
        List<String> allowed = List.of("invoice_lines", "payments");
        assertThat(cascades.stream()
                .filter(line -> allowed.stream().noneMatch(line::startsWith))
                .toList())
                .as("a cascade that would take money rows with it").isEmpty();
    }

    private int count(String sql) {
        return db.sql(sql).query(Integer.class).single();
    }
}
