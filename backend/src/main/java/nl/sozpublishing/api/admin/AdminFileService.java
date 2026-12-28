package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.storage.ContentTypes;
import nl.sozpublishing.api.common.storage.FileStorage;
import nl.sozpublishing.api.common.storage.FileVisibility;
import nl.sozpublishing.api.common.storage.StoredFile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.sql.ResultSet;
import java.util.List;
import java.util.UUID;

/**
 * Uploads for the admin screens. A cover or a photo is public, because a visitor must see it; a
 * preview PDF, a contract or a proof is private and is only ever served by a service that first
 * checks who is asking.
 */
@Service
public class AdminFileService {

    private final FileStorage storage;
    private final JdbcClient db;
    private final CurrentUser currentUser;

    public AdminFileService(FileStorage storage, JdbcClient db, CurrentUser currentUser) {
        this.storage = storage;
        this.db = db;
        this.currentUser = currentUser;
    }

    public AdminDtos.FileRow uploadImage(MultipartFile upload) {
        return toRow(storage.save(upload, ContentTypes.IMAGES, FileVisibility.PUBLIC,
                currentUser.requireId()));
    }

    public AdminDtos.FileRow uploadPdf(MultipartFile upload) {
        return toRow(storage.save(upload, ContentTypes.PDF_ONLY, FileVisibility.PRIVATE,
                currentUser.requireId()));
    }

    public AdminDtos.FileRow uploadDocument(MultipartFile upload) {
        return toRow(storage.save(upload, ContentTypes.DOCUMENTS, FileVisibility.PRIVATE,
                currentUser.requireId()));
    }

    public List<AdminDtos.FileRow> recent(int limit) {
        return db.sql("""
                        SELECT public_id, original_name, content_type, size_bytes, visibility, created_at
                        FROM stored_files
                        ORDER BY created_at DESC
                        LIMIT :limit
                        """)
                .param("limit", limit)
                .query((ResultSet rs, int rowNum) -> new AdminDtos.FileRow(
                        rs.getObject("public_id", UUID.class),
                        rs.getString("original_name"),
                        rs.getString("content_type"),
                        rs.getLong("size_bytes"),
                        rs.getString("visibility"),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    public StoredFile file(UUID publicId) {
        return storage.getByPublicId(publicId);
    }

    public byte[] read(StoredFile file) {
        return storage.read(file);
    }

    private AdminDtos.FileRow toRow(StoredFile file) {
        return new AdminDtos.FileRow(file.publicId(), file.originalName(), file.contentType(),
                file.sizeBytes(), file.visibility().name(), file.createdAt());
    }
}
