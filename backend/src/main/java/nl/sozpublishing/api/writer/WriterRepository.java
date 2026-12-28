package nl.sozpublishing.api.writer;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.publishing.ProjectPhases;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Everything the writer portal reads. The author id of the signed-in user is part of every query,
 * so another writer's project is not refused but simply never found, which answers 404 (§11).
 */
@Repository
public class WriterRepository {

    private static final String PROJECT_COLUMNS = """
            p.public_id, p.title, p.language, p.phase, p.phase_changed_at, p.expected_publication,
            p.approval_asked_at, p.approved_at, p.changes_asked_at, b.slug AS book_slug
            """;

    private final JdbcClient db;
    private final Json json;

    public WriterRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    // ---------------------------------------------------------------- the author behind the account

    /** Staff link an account to an author; until then the portal is empty but still works. */
    public Optional<Author> findAuthor(long me) {
        return db.sql("SELECT id, name FROM authors WHERE user_id = :me")
                .param("me", me)
                .query((ResultSet rs, int rowNum) -> new Author(rs.getLong("id"), rs.getString("name")))
                .optional();
    }

    // ---------------------------------------------------------------- projects

    public List<WriterDtos.ProjectSummary> projects(long authorId) {
        return db.sql("SELECT " + PROJECT_COLUMNS + """
                         FROM projects p
                         LEFT JOIN books b ON b.id = p.book_id
                         WHERE p.author_id = :author
                         ORDER BY p.updated_at DESC
                        """)
                .param("author", authorId)
                .query(this::toProject)
                .list();
    }

    public Optional<WriterDtos.ProjectSummary> project(long authorId, long projectId) {
        return db.sql("SELECT " + PROJECT_COLUMNS + """
                         FROM projects p
                         LEFT JOIN books b ON b.id = p.book_id
                         WHERE p.id = :id AND p.author_id = :author
                        """)
                .param("id", projectId)
                .param("author", authorId)
                .query(this::toProject)
                .optional();
    }

    public int projectsWaitingForApproval(long authorId) {
        return db.sql("""
                        SELECT count(*) FROM projects
                        WHERE author_id = :author AND phase = 'AUTHOR_APPROVAL' AND approved_at IS NULL
                        """)
                .param("author", authorId)
                .query(Integer.class)
                .single();
    }

    /**
     * The history as the writer may read it: the note that was written for them, never the note
     * that staff keep for themselves.
     */
    public List<WriterDtos.ProjectEventView> history(long authorId, long projectId, long me) {
        return db.sql("""
                        SELECT e.public_id, e.kind, e.from_phase, e.to_phase, e.note, e.created_by,
                               e.created_at
                        FROM project_events e
                        JOIN projects p ON p.id = e.project_id
                        WHERE e.project_id = :id AND p.author_id = :author
                        ORDER BY e.created_at DESC
                        """)
                .param("id", projectId)
                .param("author", authorId)
                .query((ResultSet rs, int rowNum) -> new WriterDtos.ProjectEventView(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("kind"),
                        rs.getString("from_phase"),
                        rs.getString("to_phase"),
                        rs.getString("note"),
                        Long.valueOf(me).equals(rs.getObject("created_by", Long.class)),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    /**
     * Writes the answer of the writer. The phase is part of the statement, so a second click or a
     * project that staff moved on in the meantime changes nothing and nothing is overwritten.
     */
    public int saveDecision(long authorId, long projectId, boolean approve) {
        String change = approve
                ? "approved_at = now(), changes_asked_at = NULL"
                : "changes_asked_at = now(), approved_at = NULL";
        return db.sql("""
                        UPDATE projects
                        SET %s, updated_at = now()
                        WHERE id = :id AND author_id = :author AND phase = 'AUTHOR_APPROVAL'
                        """.formatted(change))
                .param("id", projectId)
                .param("author", authorId)
                .update();
    }

    public void addEvent(long projectId, String kind, String note, long createdBy) {
        db.sql("""
                        INSERT INTO project_events (project_id, kind, note, created_by)
                        VALUES (:project, :kind, :note, :by)
                        """)
                .param("project", projectId)
                .param("kind", kind)
                .param("note", note)
                .param("by", createdBy)
                .update();
    }

    // ---------------------------------------------------------------- books

    public List<Book> books(long authorId, String language) {
        return db.sql("""
                        SELECT b.id, b.public_id, b.slug, b.title, b.status, b.stock
                        FROM book_authors ba
                        JOIN books b ON b.id = ba.book_id
                        WHERE ba.author_id = :author
                        ORDER BY b.published_on DESC NULLS LAST, b.id DESC
                        """)
                .param("author", authorId)
                .query((ResultSet rs, int rowNum) -> new Book(
                        rs.getLong("id"),
                        rs.getObject("public_id", UUID.class),
                        rs.getString("slug"),
                        json.readText(rs.getString("title")).in(language),
                        rs.getString("status"),
                        rs.getInt("stock")))
                .list();
    }

    // ---------------------------------------------------------------- documents

    /** Only what staff marked as visible to the author, and only for this author (§11). */
    public List<WriterDtos.DocumentView> documents(long authorId, Long projectId) {
        return db.sql("""
                        SELECT d.public_id, d.title, d.kind, p.public_id AS project_public_id,
                               p.title AS project_title, f.original_name, f.size_bytes, d.created_at
                        FROM documents d
                        JOIN stored_files f ON f.id = d.file_id
                        LEFT JOIN projects p ON p.id = d.project_id
                        WHERE d.visible_to_author
                          AND (d.author_id = :author OR p.author_id = :author)
                          AND (CAST(:project AS bigint) IS NULL OR d.project_id = :project)
                        ORDER BY d.created_at DESC
                        """)
                .param("author", authorId)
                .param("project", projectId)
                .query((ResultSet rs, int rowNum) -> new WriterDtos.DocumentView(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("title"),
                        rs.getString("kind"),
                        rs.getObject("project_public_id", UUID.class),
                        rs.getString("project_title"),
                        rs.getString("original_name"),
                        rs.getLong("size_bytes"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    public Optional<Long> documentFileId(long authorId, UUID documentPublicId) {
        return db.sql("""
                        SELECT d.file_id
                        FROM documents d
                        LEFT JOIN projects p ON p.id = d.project_id
                        WHERE d.public_id = :id AND d.visible_to_author
                          AND (d.author_id = :author OR p.author_id = :author)
                        """)
                .param("id", documentPublicId)
                .param("author", authorId)
                .query(Long.class)
                .optional();
    }

    // ---------------------------------------------------------------- mapping

    private WriterDtos.ProjectSummary toProject(ResultSet rs, int rowNum) throws SQLException {
        String phase = rs.getString("phase");
        // Waiting means the writer has not answered at all. Asking for changes is an answer:
        // it clears approved_at and sets changes_asked_at, and until the office moves the
        // project on the writer must not be asked the same question again.
        boolean waiting = ProjectPhases.AUTHOR_APPROVAL.equals(phase)
                && rs.getTimestamp("approved_at") == null
                && rs.getTimestamp("changes_asked_at") == null;
        return new WriterDtos.ProjectSummary(
                rs.getObject("public_id", UUID.class),
                rs.getString("title"),
                rs.getString("language"),
                phase,
                ProjectPhases.step(phase) + 1,
                ProjectPhases.ORDER.size(),
                ProjectPhases.progress(phase),
                rs.getTimestamp("phase_changed_at").toInstant(),
                rs.getDate("expected_publication") == null
                        ? null : rs.getDate("expected_publication").toLocalDate(),
                waiting,
                rs.getTimestamp("approved_at") == null ? null : rs.getTimestamp("approved_at").toInstant(),
                rs.getTimestamp("changes_asked_at") == null
                        ? null : rs.getTimestamp("changes_asked_at").toInstant(),
                rs.getString("book_slug"));
    }

    public record Author(long id, String name) {
    }

    public record Book(long id, UUID publicId, String slug, String title, String status, int stock) {
    }
}
