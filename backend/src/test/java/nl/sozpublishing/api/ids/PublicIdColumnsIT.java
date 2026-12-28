package nl.sozpublishing.api.ids;

import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The first proof of the {@code ids} phase (§5.2): every table that has a bigint key of its own
 * carries a {@code public_id uuid}, filled on every row, unique, and defaulted to
 * {@code gen_random_uuid()}. The test asks the database for the list of tables, so a table added
 * later cannot be forgotten.
 */
@ItTest
@DisplayName("Every table with its own id has a public id")
class PublicIdColumnsIT {

    @Autowired
    private JdbcClient db;

    private List<String> tablesWithOwnId() {
        return db.sql("""
                        SELECT table_name FROM information_schema.columns
                        WHERE table_schema = 'public' AND column_name = 'id' AND data_type = 'bigint'
                        ORDER BY table_name
                        """)
                .query(String.class)
                .list();
    }

    @Test
    @DisplayName("the column is there, not null, unique and random by default")
    void everyTableCarriesAPublicId() {
        List<String> tables = tablesWithOwnId();
        assertThat(tables).as("tables with a bigint id of their own").isNotEmpty();

        for (String table : tables) {
            var column = db.sql("""
                            SELECT data_type || '|' || is_nullable || '|' || coalesce(column_default, '')
                            FROM information_schema.columns
                            WHERE table_schema = 'public' AND table_name = :t AND column_name = 'public_id'
                            """)
                    .param("t", table)
                    .query(String.class)
                    .optional();

            assertThat(column).as("%s has a public_id column", table).isPresent();
            assertThat(column.get()).as("%s.public_id is uuid, not null and random by default", table)
                    .isEqualTo("uuid|NO|gen_random_uuid()");

            Long unique = db.sql("""
                            SELECT count(*) FROM pg_index i
                            JOIN pg_class t ON t.oid = i.indrelid
                            JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY (i.indkey)
                            WHERE t.relname = :t AND a.attname = 'public_id'
                              AND i.indisunique AND i.indnatts = 1
                            """)
                    .param("t", table)
                    .query(Long.class)
                    .single();
            assertThat(unique).as("%s.public_id has a unique index", table).isEqualTo(1L);
        }
    }

    @Test
    @DisplayName("every row the demo data made has a version 4 uuid")
    void everyRowHasARandomUuid() {
        for (String table : tablesWithOwnId()) {
            Long wrong = db.sql("SELECT count(*) FROM " + table
                            + " WHERE public_id IS NULL OR public_id::text !~ :v4")
                    .param("v4", "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$")
                    .query(Long.class)
                    .single();
            assertThat(wrong).as("%s rows without a version 4 public_id", table).isZero();
        }
    }
}
