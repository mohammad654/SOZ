package nl.sozpublishing.api.common.db;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

/**
 * A moment on its way into a query. The PostgreSQL driver cannot bind an {@link Instant}, and a
 * {@code java.sql.Timestamp} would be read in the time zone the machine happens to have, which
 * would move the moment. An {@link OffsetDateTime} at UTC says exactly what it means, which is
 * what every {@code timestamptz} column in this database holds (§9).
 */
public final class SqlTime {

    private SqlTime() {
    }

    public static OffsetDateTime at(Instant moment) {
        return moment == null ? null : moment.atOffset(ZoneOffset.UTC);
    }

    public static OffsetDateTime now() {
        return OffsetDateTime.now(ZoneOffset.UTC);
    }
}
