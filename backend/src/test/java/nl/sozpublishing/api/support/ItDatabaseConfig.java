package nl.sozpublishing.api.support;

import org.flywaydb.core.Flyway;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;

/**
 * Empties the test database and runs every migration on it, so a test run always starts on a
 * clean schema. {@link nl.sozpublishing.api.common.demo.DemoDataLoader} needs that: its rows
 * carry fixed ids and it refuses a database that already holds accounts.
 *
 * <p>It asks the connection which database it is in and refuses to clean anything but
 * {@code soz_it}. A wrong value in the environment can then never empty the working database.
 */
@TestConfiguration(proxyBeanMethods = false)
public class ItDatabaseConfig {

    /** Only this database may be emptied. */
    private static final String ALLOWED_DATABASE = "soz_it";

    @Bean
    public FlywayMigrationStrategy cleanBeforeMigrate() {
        return flyway -> {
            String database = databaseName(flyway);
            if (!ALLOWED_DATABASE.equals(database)) {
                throw new IllegalStateException("The tests may only empty the " + ALLOWED_DATABASE
                        + " database. Pointed at: '" + database
                        + "'. Set SOZ_IT_DB_URL to the test database and run it again.");
            }
            flyway.clean();
            flyway.migrate();
        };
    }

    /** The database the connection is really in, not what a URL claims. */
    private static String databaseName(Flyway flyway) {
        DataSource dataSource = flyway.getConfiguration().getDataSource();
        if (dataSource == null) {
            throw new IllegalStateException("The tests found no data source to check.");
        }
        try (Connection connection = dataSource.getConnection()) {
            return connection.getCatalog();
        } catch (SQLException e) {
            throw new IllegalStateException("Could not ask the database for its name", e);
        }
    }
}
