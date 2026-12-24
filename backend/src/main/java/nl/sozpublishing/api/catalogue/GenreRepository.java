package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.text.LocalizedText;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;

/** The genres, with their names in every language. */
@Repository
public class GenreRepository {

    private final JdbcClient db;
    private final Json json;

    public GenreRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    public List<PublicBookDto.GenreRef> findAll(String language) {
        return db.sql("SELECT slug, name::text AS name FROM genres ORDER BY sort_order, slug")
                .query((rs, rowNum) -> new PublicBookDto.GenreRef(rs.getString("slug"),
                        json.readText(rs.getString("name")).in(language)))
                .list();
    }

    public List<GenreRow> findAllRaw() {
        return db.sql("SELECT id, slug, name::text AS name, sort_order FROM genres ORDER BY sort_order, slug")
                .query((rs, rowNum) -> new GenreRow(rs.getLong("id"), rs.getString("slug"),
                        json.readText(rs.getString("name")), rs.getInt("sort_order")))
                .list();
    }

    /** A genre with its name in every language, for the admin screens. */
    public record GenreRow(long id, String slug, LocalizedText name, int sortOrder) {
    }
}
