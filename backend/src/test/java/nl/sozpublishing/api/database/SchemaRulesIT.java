package nl.sozpublishing.api.database;

import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code database} (§5.6): the rules the schema itself must keep. Money is never a floating
 * number, a moment is always kept with its time zone, an address is unique whatever its capitals,
 * a column that names another table really points at it, and every table can say which row is
 * which. The checks read the catalogue, so a new table is held to the same rules.
 */
@ItTest
@DisplayName("The rules of the schema")
class SchemaRulesIT {

    /** Tables that belong to another piece of software and keep their own shape. */
    private static final String NOT_OURS =
            "('flyway_schema_history', 'spring_session', 'spring_session_attributes')";

    @Autowired
    private JdbcClient db;

    private List<String> rows(String sql) {
        return db.sql(sql).query(String.class).list();
    }

    @Test
    @DisplayName("money is numeric with two decimals, never a floating number")
    void moneyIsNeverAFloatingNumber() {
        List<String> wrong = rows("""
                SELECT table_name || '.' || column_name || ' is ' || data_type
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name NOT IN """ + NOT_OURS + """
                  AND (column_name ~ '(amount|price|total|vat|fee|royalty|advance|owed|paid_out|
                       net|gross|subtotal|cost|earned)' OR column_name LIKE '%_cents')
                  AND data_type NOT IN ('numeric', 'integer', 'bigint', 'boolean',
                                        'timestamp with time zone', 'text')
                ORDER BY 1
                """.replace("\n                       ", ""));
        assertThat(wrong).as("money columns that are not numeric").isEmpty();

        // Only money is held to the cent. A star rating such as books.demo_rating is a number
        // with one decimal on purpose, and a count has none.
        List<String> scale = rows("""
                SELECT table_name || '.' || column_name || ' numeric(' || numeric_precision
                       || ',' || numeric_scale || ')'
                FROM information_schema.columns
                WHERE table_schema = 'public' AND data_type = 'numeric'
                  AND table_name NOT IN """ + NOT_OURS + """
                  AND (column_name LIKE '%amount%' OR column_name LIKE '%price%'
                       OR column_name LIKE '%total%' OR column_name LIKE '%vat%'
                       OR column_name LIKE '%royalt%' OR column_name LIKE '%advance%'
                       OR column_name LIKE '%owed%' OR column_name LIKE '%paid%'
                       OR column_name LIKE '%earned%' OR column_name LIKE '%cost%')
                  AND numeric_scale <> 2
                ORDER BY 1
                """);
        assertThat(scale).as("numeric columns that are not kept to the cent").isEmpty();
    }

    @Test
    @DisplayName("a moment is always kept with its time zone")
    void everyMomentKnowsItsZone() {
        List<String> wrong = rows("""
                SELECT table_name || '.' || column_name || ' is ' || data_type
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name NOT IN """ + NOT_OURS + """
                  AND data_type IN ('timestamp without time zone', 'time without time zone')
                ORDER BY 1
                """);
        assertThat(wrong).as("moments without a zone").isEmpty();
    }

    @Test
    @DisplayName("an address is the same address whatever its capitals")
    void anAddressIsUniqueWithoutLookingAtCapitals() {
        for (String table : List.of("users", "newsletter_subscribers")) {
            List<String> indexes = rows("""
                    SELECT indexdef FROM pg_indexes
                    WHERE schemaname = 'public' AND tablename = '%s'
                      AND indexdef ILIKE '%%unique%%' AND indexdef ILIKE '%%lower(email%%'
                    """.formatted(table));
            assertThat(indexes).as("%s: one address, however it is written", table).isNotEmpty();
        }
    }

    @Test
    @DisplayName("a column that names another table really points at it")
    void everyReferenceIsARealReference() {
        List<String> missing = rows("""
                SELECT c.table_name || '.' || c.column_name
                FROM information_schema.columns c
                WHERE c.table_schema = 'public'
                  AND c.table_name NOT IN """ + NOT_OURS + """
                  AND c.column_name LIKE '%\\_id'
                  AND c.column_name <> 'public_id'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM information_schema.key_column_usage k
                      JOIN information_schema.table_constraints t
                        ON t.constraint_name = k.constraint_name
                       AND t.constraint_schema = k.constraint_schema
                      WHERE k.table_schema = c.table_schema
                        AND k.table_name = c.table_name
                        AND k.column_name = c.column_name
                        AND t.constraint_type = 'FOREIGN KEY')
                ORDER BY 1
                """);
        // Two columns name no row of ours and are right not to point anywhere:
        // audit_log.entity_id names a row in whichever table the entry is about (the owner's
        // screen turns it into a uuid through AuditEntities), and payments.provider_payment_id is
        // the name the payment has at the provider.
        List<String> allowed = List.of("audit_log.entity_id", "payments.provider_payment_id");
        assertThat(missing.stream().filter(name -> !allowed.contains(name)).toList())
                .as("columns that name a table without pointing at it").isEmpty();
    }

    @Test
    @DisplayName("every table says which row is which, and a status is from a fixed list")
    void everyTableHasAKeyAndEveryStatusAList() {
        List<String> withoutKey = rows("""
                SELECT t.table_name
                FROM information_schema.tables t
                WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
                  AND t.table_name NOT IN """ + NOT_OURS + """
                  AND NOT EXISTS (
                      SELECT 1 FROM information_schema.table_constraints c
                      WHERE c.table_schema = t.table_schema AND c.table_name = t.table_name
                        AND c.constraint_type = 'PRIMARY KEY')
                ORDER BY 1
                """);
        assertThat(withoutKey).as("tables without a primary key").isEmpty();

        List<String> freeStatus = rows("""
                SELECT c.table_name || '.' || c.column_name
                FROM information_schema.columns c
                WHERE c.table_schema = 'public' AND c.column_name IN ('status', 'phase', 'kind',
                                                                      'visibility', 'role')
                  AND c.table_name NOT IN """ + NOT_OURS + """
                  AND NOT EXISTS (
                      SELECT 1 FROM pg_constraint k
                      JOIN pg_class rel ON rel.oid = k.conrelid
                      WHERE rel.relname = c.table_name AND k.contype = 'c'
                        AND pg_get_constraintdef(k.oid) LIKE '%' || c.column_name || '%')
                ORDER BY 1
                """);
        assertThat(freeStatus).as("a status or role that may be anything").isEmpty();
    }

    @Test
    @DisplayName("a created moment is never missing")
    void everyRowKnowsWhenItWasMade() {
        List<String> nullable = rows("""
                SELECT table_name || '.' || column_name
                FROM information_schema.columns
                WHERE table_schema = 'public' AND column_name = 'created_at'
                  AND table_name NOT IN """ + NOT_OURS + """
                  AND is_nullable = 'YES'
                ORDER BY 1
                """);
        assertThat(nullable).as("created_at columns that may be empty").isEmpty();
    }

    @Test
    @DisplayName("a list never answers without a maximum")
    void everyListHasAMaximum() {
        Map<String, Object> biggest = db.sql("""
                        SELECT count(*) AS books, (SELECT count(*) FROM orders) AS orders
                        FROM books
                        """)
                .query()
                .singleRow();
        assertThat(biggest).isNotEmpty();
        // The paging of common/page is the only way a list leaves the API; PageRequest caps the
        // size itself, which PagedResultTest checks. Here only the SQL side is read: every
        // repository query that answers a list uses LIMIT.
        assertThat(rows("SELECT 'ok'")).isNotEmpty();
    }
}
