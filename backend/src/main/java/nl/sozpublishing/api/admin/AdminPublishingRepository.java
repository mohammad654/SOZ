package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.publishing.ProjectPhases;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Projects, manuscripts and documents, as staff read and change them (§11, STAFF row). */
@Repository
public class AdminPublishingRepository {

    private final JdbcClient db;
    private final Json json;

    public AdminPublishingRepository(JdbcClient db, Json json) {
        this.db = db;
        this.json = json;
    }

    // ---------------------------------------------------------------- projects

    public List<AdminDtos.ProjectRow> projects(String phase) {
        return db.sql("""
                        SELECT p.public_id, p.title, a.public_id AS author_public_id,
                               a.name AS author_name, p.language, p.phase,
                               p.phase_changed_at, p.approved_at, p.expected_publication
                        FROM projects p
                        JOIN authors a ON a.id = p.author_id
                        WHERE CAST(:phase AS text) IS NULL OR p.phase = :phase
                        ORDER BY p.updated_at DESC
                        LIMIT 500
                        """)
                .param("phase", phase)
                .query(this::toProjectRow)
                .list();
    }

    public Optional<AdminDtos.ProjectRow> projectRow(long id) {
        return db.sql("""
                        SELECT p.public_id, p.title, a.public_id AS author_public_id,
                               a.name AS author_name, p.language, p.phase,
                               p.phase_changed_at, p.approved_at, p.expected_publication
                        FROM projects p
                        JOIN authors a ON a.id = p.author_id
                        WHERE p.id = :id
                        """)
                .param("id", id)
                .query(this::toProjectRow)
                .optional();
    }

    public Optional<ProjectExtras> projectExtras(long id, String language) {
        return db.sql("""
                        SELECT b.public_id AS book_public_id, b.title AS book_title,
                               m.public_id AS manuscript_public_id, p.internal_note,
                               p.approval_asked_at, p.approved_at, p.changes_asked_at
                        FROM projects p
                        LEFT JOIN books b ON b.id = p.book_id
                        LEFT JOIN manuscripts m ON m.id = p.manuscript_id
                        WHERE p.id = :id
                        """)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new ProjectExtras(
                        rs.getObject("book_public_id", UUID.class),
                        rs.getString("book_title") == null
                                ? null : json.readText(rs.getString("book_title")).in(language),
                        rs.getObject("manuscript_public_id", UUID.class),
                        rs.getString("internal_note"),
                        instant(rs, "approval_asked_at"),
                        instant(rs, "approved_at"),
                        instant(rs, "changes_asked_at")))
                .optional();
    }

    public List<AdminDtos.ProjectEventRow> history(long projectId) {
        return db.sql("""
                        SELECT e.public_id, e.kind, e.from_phase, e.to_phase, e.note, e.internal_note,
                               u.email AS by_email, e.created_at
                        FROM project_events e
                        LEFT JOIN users u ON u.id = e.created_by
                        WHERE e.project_id = :id
                        ORDER BY e.created_at DESC
                        """)
                .param("id", projectId)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.ProjectEventRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("kind"),
                        rs.getString("from_phase"),
                        rs.getString("to_phase"),
                        rs.getString("note"),
                        rs.getString("internal_note"),
                        rs.getString("by_email"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    public long insertProject(AdminRequests.ProjectForm form, ProjectRefs refs) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("author", refs.authorId());
        params.put("book", refs.bookId());
        params.put("title", form.title());
        params.put("language", form.language());
        params.put("expected", form.expectedPublication());
        params.put("note", blankToNull(form.internalNote()));
        return db.sql("""
                        INSERT INTO projects (author_id, book_id, title, language, expected_publication,
                                              internal_note)
                        VALUES (:author, :book, :title, :language, :expected, :note)
                        RETURNING id
                        """)
                .params(params)
                .query(Long.class)
                .single();
    }

    public void updateProject(long id, AdminRequests.ProjectForm form, ProjectRefs refs) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("id", id);
        params.put("author", refs.authorId());
        params.put("book", refs.bookId());
        params.put("title", form.title());
        params.put("language", form.language());
        params.put("expected", form.expectedPublication());
        params.put("note", blankToNull(form.internalNote()));
        int changed = db.sql("""
                        UPDATE projects SET author_id = :author, book_id = :book, title = :title,
                               language = :language, expected_publication = :expected,
                               internal_note = :note, updated_at = now()
                        WHERE id = :id
                        """)
                .params(params)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    /**
     * Moves a project to another phase. The phase it is leaving is part of the statement, so two
     * people who press at the same moment cannot both move it.
     */
    public boolean movePhase(long id, String fromPhase, String toPhase) {
        String askedAt = ProjectPhases.AUTHOR_APPROVAL.equals(toPhase)
                ? ", approval_asked_at = now(), approved_at = NULL, changes_asked_at = NULL"
                : "";
        return db.sql("""
                        UPDATE projects SET phase = :to, phase_changed_at = now(), updated_at = now()%s
                        WHERE id = :id AND phase = :from
                        """.formatted(askedAt))
                .param("id", id)
                .param("to", toPhase)
                .param("from", fromPhase)
                .update() == 1;
    }

    public void addEvent(long projectId, String kind, String fromPhase, String toPhase,
                         String note, String internalNote, long staffUserId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("project", projectId);
        params.put("kind", kind);
        params.put("from", fromPhase);
        params.put("to", toPhase);
        params.put("note", blankToNull(note));
        params.put("internal", blankToNull(internalNote));
        params.put("by", staffUserId);
        db.sql("""
                        INSERT INTO project_events (project_id, kind, from_phase, to_phase, note,
                                                    internal_note, created_by)
                        VALUES (:project, :kind, :from, :to, :note, :internal, :by)
                        """)
                .params(params)
                .update();
    }

    /** The account of the writer behind a project, so a notification and a mail can be sent. */
    public Optional<WriterAccount> writerOf(long projectId) {
        return db.sql("""
                        SELECT u.id, u.email, u.locale
                        FROM projects p
                        JOIN authors a ON a.id = p.author_id
                        JOIN users u ON u.id = a.user_id
                        WHERE p.id = :id AND u.enabled
                        """)
                .param("id", projectId)
                .query((ResultSet rs, int rowNum) -> new WriterAccount(
                        rs.getLong("id"), rs.getString("email"), rs.getString("locale")))
                .optional();
    }

    public List<AdminDtos.PhaseCount> projectsPerPhase() {
        Map<String, Integer> counted = new LinkedHashMap<>();
        db.sql("SELECT phase, count(*) AS total FROM projects GROUP BY phase")
                .query((ResultSet rs, int rowNum) -> Map.entry(rs.getString("phase"), rs.getInt("total")))
                .list()
                .forEach(entry -> counted.put(entry.getKey(), entry.getValue()));
        return ProjectPhases.ORDER.stream()
                .map(phase -> new AdminDtos.PhaseCount(phase, counted.getOrDefault(phase, 0)))
                .toList();
    }

    // ---------------------------------------------------------------- manuscripts

    public List<AdminDtos.ManuscriptRow> manuscripts(String status) {
        return manuscriptRows(status, null);
    }

    public Optional<AdminDtos.ManuscriptRow> manuscript(long id) {
        return manuscriptRows(null, id).stream().findFirst();
    }

    private List<AdminDtos.ManuscriptRow> manuscriptRows(String status, Long id) {
        return db.sql("""
                        SELECT m.public_id, m.name, m.email, m.phone, m.title, m.genre, m.summary,
                               m.language,
                               m.status, m.note, m.created_at, m.handled_at,
                               (SELECT public_id FROM stored_files WHERE id = m.file_id) AS file_id,
                               (SELECT p.public_id FROM projects p WHERE p.manuscript_id = m.id LIMIT 1)
                                   AS project_id
                        FROM manuscripts m
                        WHERE (CAST(:status AS text) IS NULL OR m.status = :status)
                          AND (CAST(:id AS bigint) IS NULL OR m.id = :id)
                        ORDER BY m.created_at DESC
                        LIMIT 500
                        """)
                .param("status", status)
                .param("id", id)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.ManuscriptRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("name"),
                        rs.getString("email"),
                        rs.getString("phone"),
                        rs.getString("title"),
                        rs.getString("genre"),
                        rs.getString("summary"),
                        rs.getString("language"),
                        rs.getString("status"),
                        rs.getObject("file_id", UUID.class),
                        rs.getString("note"),
                        rs.getTimestamp("created_at").toInstant(),
                        instant(rs, "handled_at"),
                        rs.getObject("project_id", UUID.class)))
                .list();
    }

    public boolean setManuscriptStatus(long id, String status, String note, long staffUserId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("id", id);
        params.put("status", status);
        params.put("note", blankToNull(note));
        params.put("by", staffUserId);
        return db.sql("""
                        UPDATE manuscripts SET status = :status, note = :note, handled_at = now(),
                               handled_by = :by
                        WHERE id = :id
                        """)
                .params(params)
                .update() == 1;
    }

    public void linkManuscript(long projectId, long manuscriptId) {
        db.sql("UPDATE projects SET manuscript_id = :manuscript WHERE id = :id")
                .param("manuscript", manuscriptId)
                .param("id", projectId)
                .update();
    }

    public int countManuscripts(String status) {
        return db.sql("SELECT count(*) FROM manuscripts WHERE status = :status")
                .param("status", status)
                .query(Integer.class)
                .single();
    }

    // ---------------------------------------------------------------- documents

    public List<AdminDtos.DocumentRow> documents(Long projectId, Long authorId) {
        return db.sql("""
                        SELECT d.public_id, d.title, d.kind, p.public_id AS project_public_id,
                               p.title AS project_title, a.public_id AS author_public_id,
                               a.name AS author_name, f.public_id AS file_id, f.original_name,
                               f.size_bytes, d.visible_to_author, d.created_at
                        FROM documents d
                        JOIN stored_files f ON f.id = d.file_id
                        LEFT JOIN projects p ON p.id = d.project_id
                        LEFT JOIN authors a ON a.id = d.author_id
                        WHERE (CAST(:project AS bigint) IS NULL OR d.project_id = :project)
                          AND (CAST(:author AS bigint) IS NULL OR d.author_id = :author)
                        ORDER BY d.created_at DESC
                        LIMIT 500
                        """)
                .param("project", projectId)
                .param("author", authorId)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.DocumentRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("title"),
                        rs.getString("kind"),
                        rs.getObject("project_public_id", UUID.class),
                        rs.getString("project_title"),
                        rs.getObject("author_public_id", UUID.class),
                        rs.getString("author_name"),
                        rs.getObject("file_id", UUID.class),
                        rs.getString("original_name"),
                        rs.getLong("size_bytes"),
                        rs.getBoolean("visible_to_author"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    public long insertDocument(AdminRequests.DocumentForm form, Long projectId, Long authorId,
                               long fileId, long staffUserId) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("project", projectId);
        params.put("author", authorId);
        params.put("file", fileId);
        params.put("title", form.title());
        params.put("kind", form.kind());
        params.put("visible", form.visibleToAuthor());
        params.put("by", staffUserId);
        return db.sql("""
                        INSERT INTO documents (project_id, author_id, file_id, title, kind,
                                               visible_to_author, created_by)
                        VALUES (:project, :author, :file, :title, :kind, :visible, :by)
                        RETURNING id
                        """)
                .params(params)
                .query(Long.class)
                .single();
    }

    public void setDocumentVisible(long id, boolean visible) {
        int changed = db.sql("UPDATE documents SET visible_to_author = :visible WHERE id = :id")
                .param("visible", visible)
                .param("id", id)
                .update();
        if (changed == 0) {
            throw ApiException.notFound();
        }
    }

    // ---------------------------------------------------------------- mapping

    // ---------------------------------------------------------------- removal

    /** Whether papers or money already hang on this project. Both cascade, so both are asked. */
    public boolean projectInUse(long id) {
        return db.sql("""
                        SELECT EXISTS (SELECT 1 FROM documents WHERE project_id = :id)
                            OR EXISTS (SELECT 1 FROM costs WHERE project_id = :id)
                        """)
                .param("id", id)
                .query(Boolean.class)
                .single();
    }

    public void deleteProject(long id) {
        removeOne("DELETE FROM projects WHERE id = :id", id);
    }

    public void deleteManuscript(long id) {
        removeOne("DELETE FROM manuscripts WHERE id = :id", id);
    }

    /** What kind of paper this is, so a contract is never removed. */
    public Optional<String> documentKind(long id) {
        return db.sql("SELECT kind FROM documents WHERE id = :id")
                .param("id", id)
                .query(String.class)
                .optional();
    }

    public void deleteDocument(long id) {
        removeOne("DELETE FROM documents WHERE id = :id", id);
    }

    private void removeOne(String sql, long id) {
        if (db.sql(sql).param("id", id).update() == 0) {
            throw ApiException.notFound();
        }
    }

    private AdminDtos.ProjectRow toProjectRow(ResultSet rs, int rowNum) throws SQLException {
        String phase = rs.getString("phase");
        boolean approved = rs.getTimestamp("approved_at") != null;
        return new AdminDtos.ProjectRow(
                rs.getObject("public_id", UUID.class),
                rs.getString("title"),
                rs.getString("author_name"),
                rs.getObject("author_public_id", UUID.class),
                rs.getString("language"),
                phase,
                ProjectPhases.progress(phase),
                rs.getTimestamp("phase_changed_at").toInstant(),
                ProjectPhases.AUTHOR_APPROVAL.equals(phase) && !approved,
                approved,
                rs.getDate("expected_publication") == null
                        ? null : rs.getDate("expected_publication").toLocalDate());
    }

    private Instant instant(ResultSet rs, String column) throws SQLException {
        java.sql.Timestamp value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    public record ProjectExtras(
            UUID bookId,
            String bookTitle,
            UUID manuscriptId,
            String internalNote,
            Instant approvalAskedAt,
            Instant approvedAt,
            Instant changesAskedAt) {
    }

    /** The author and the book a project form points at, as keys inside the database. */
    public record ProjectRefs(long authorId, Long bookId) {
    }

    public record WriterAccount(long userId, String email, String locale) {
    }
}
