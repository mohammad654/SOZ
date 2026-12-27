package nl.sozpublishing.api.golive;

import nl.sozpublishing.api.support.ApiClient;
import nl.sozpublishing.api.support.ItTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The first proof of the go-live run: the API comes up on an empty database with every
 * migration applied, and it answers.
 */
@ItTest
@DisplayName("The API starts on an empty database with all migrations")
class ApiStartsIT {

    @Autowired
    private JdbcClient db;

    @LocalServerPort
    private int port;

    @Test
    @DisplayName("every migration file ran and none failed")
    void everyMigrationRan() throws IOException {
        List<String> onDisk = migrationVersions();
        assertThat(onDisk).as("migration files under db/migration").isNotEmpty();

        List<String> applied = db.sql("""
                        SELECT version FROM flyway_schema_history
                        WHERE success AND version IS NOT NULL ORDER BY installed_rank
                        """)
                .query(String.class)
                .list();

        assertThat(applied).containsExactlyInAnyOrderElementsOf(onDisk);
    }

    @Test
    @DisplayName("the schema is the migrated one, not an empty database")
    void theSchemaIsThere() {
        Integer tables = db.sql("""
                        SELECT count(*) FROM information_schema.tables
                        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
                        """)
                .query(Integer.class)
                .single();
        assertThat(tables).isGreaterThan(20);
    }

    @Test
    @DisplayName("health is up and the public API answers")
    void itAnswers() {
        ApiClient visitor = new ApiClient(port);

        ApiClient.Response health = visitor.get("/actuator/health");
        assertThat(health.status()).isEqualTo(200);
        assertThat(health.body()).contains("UP");

        ApiClient.Response me = visitor.get("/api/v1/auth/me");
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.json()).containsEntry("signedIn", false);
    }

    /** V8__order_public_ids.sql -> "8", the form Flyway writes in flyway_schema_history. */
    private static List<String> migrationVersions() throws IOException {
        Resource[] files = new PathMatchingResourcePatternResolver()
                .getResources("classpath:db/migration/V*__*.sql");
        return Arrays.stream(files)
                .map(Resource::getFilename)
                .filter(name -> name != null)
                .map(name -> name.substring(1, name.indexOf("__")))
                .toList();
    }
}
