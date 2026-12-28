package nl.sozpublishing.api.database;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Phase {@code database} (§5.6): the migrations do not only run on an empty database but also on
 * one that already holds rows. A copy of the working {@code soz} database is made, the public ids
 * of V8 to V14 are taken off it again, and then Flyway is asked to do its work: exactly the
 * situation of a server that is a few versions behind. The working database itself is never
 * touched — it is only read as a template — and the copy is thrown away afterwards.
 */
@DisplayName("Every migration on a database that already holds rows")
class MigrationsOnDataIT {

    /** The only database this test may make and drop. */
    private static final String COPY = "soz_migrate";

    /** The migrations that add a public id; they are the ones put back here. */
    private static final int FIRST_PUBLIC_ID_VERSION = 8;

    private static final List<String> COUNTED = List.of(
            "users", "authors", "books", "orders", "order_items", "projects", "invoices", "sales");

    private final String host = System.getenv().getOrDefault("SOZ_IT_DB_URL",
            "jdbc:postgresql://localhost:55432/soz_it").replaceAll("/[^/]+$", "/");
    private final String username = System.getenv().getOrDefault("SOZ_DB_USERNAME", "soz");
    private final String password = System.getenv().getOrDefault("SOZ_DB_PASSWORD", "");

    private Connection open(String database) throws SQLException {
        return DriverManager.getConnection(host + database, username, password);
    }

    private void run(Connection connection, String sql) throws SQLException {
        try (Statement statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private Map<String, Integer> counts(Connection connection) throws SQLException {
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (String table : COUNTED) {
            try (Statement statement = connection.createStatement();
                 ResultSet rs = statement.executeQuery("SELECT count(*) FROM " + table)) {
                rs.next();
                counts.put(table, rs.getInt(1));
            }
        }
        return counts;
    }

    @Test
    @DisplayName("runs on a copy of the working database and fills every new id")
    void everyMigrationRunsOnACopyWithData() throws SQLException {
        assertThat(COPY).as("this test makes and drops only one database").isEqualTo("soz_migrate");

        try (Connection admin = open("postgres")) {
            dropTheCopy(admin);
            // A template copy is the whole database, rows and all, without a dump file in between.
            run(admin, "CREATE DATABASE " + COPY + " TEMPLATE soz");
        }

        try {
            Map<String, Integer> before;
            List<String> tables = new ArrayList<>();
            try (Connection copy = open(COPY)) {
                assertThat(copy.getCatalog()).as("the copy, never the working database")
                        .isEqualTo(COPY);
                before = counts(copy);
                assertThat(before.get("users")).as("the copy holds the rows of the working database")
                        .isPositive();
                assertThat(before.get("books")).isPositive();

                // Back to the state of V7: the ids of V8 and later are taken off, the rows stay.
                try (Statement statement = copy.createStatement();
                     ResultSet rs = statement.executeQuery("""
                             SELECT table_name FROM information_schema.columns
                             WHERE table_schema = 'public' AND column_name = 'public_id'
                             ORDER BY table_name
                             """)) {
                    while (rs.next()) {
                        tables.add(rs.getString(1));
                    }
                }
                assertThat(tables).as("tables with a public id").hasSizeGreaterThan(30);
                for (String table : tables) {
                    run(copy, "ALTER TABLE " + table + " DROP COLUMN public_id");
                }
                run(copy, "DELETE FROM flyway_schema_history WHERE version::int >= "
                        + FIRST_PUBLIC_ID_VERSION);
            }

            MigrateResult result = Flyway.configure()
                    .dataSource(host + COPY, username, password)
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();
            assertThat(result.success).as("the migrations ran").isTrue();
            assertThat(result.migrationsExecuted)
                    .as("and there were some to run").isGreaterThanOrEqualTo(tables.size() > 0 ? 1 : 0);

            try (Connection copy = open(COPY)) {
                assertThat(counts(copy)).as("no row was lost or added by a migration")
                        .isEqualTo(before);
                for (String table : tables) {
                    try (Statement statement = copy.createStatement();
                         ResultSet rs = statement.executeQuery("""
                                 SELECT count(*) AS rows, count(DISTINCT public_id) AS ids,
                                        count(*) FILTER (WHERE public_id IS NULL) AS empty
                                 FROM %s
                                 """.formatted(table))) {
                        rs.next();
                        assertThat(rs.getInt("empty")).as("%s: every row has an id", table).isZero();
                        assertThat(rs.getInt("ids")).as("%s: no two rows share one", table)
                                .isEqualTo(rs.getInt("rows"));
                    }
                }
            }
        } finally {
            try (Connection admin = open("postgres")) {
                dropTheCopy(admin);
            }
        }
    }

    private void dropTheCopy(Connection admin) throws SQLException {
        run(admin, """
                SELECT pg_terminate_backend(pid) FROM pg_stat_activity
                WHERE datname = '%s' AND pid <> pg_backend_pid()
                """.formatted(COPY));
        run(admin, "DROP DATABASE IF EXISTS " + COPY);
    }
}
