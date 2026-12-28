package nl.sozpublishing.api.common.storage;

import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.db.SqlTime;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Saves uploads outside the web folder with a random name, after checking the size and the real
 * type of the first bytes. Nothing in the API serves a file straight from the disk: a service
 * looks the row up first and decides whether this visitor may have it.
 */
@Service
public class FileStorage {

    private static final int HEAD_BYTES = 64;

    private final JdbcClient db;
    private final SozProperties properties;
    private final Path root;

    public FileStorage(JdbcClient db, SozProperties properties) {
        this.db = db;
        this.properties = properties;
        this.root = Path.of(properties.storage().dir()).toAbsolutePath().normalize();
    }

    @Transactional
    public StoredFile save(MultipartFile upload, Set<String> allowedTypes, FileVisibility visibility, Long uploadedBy) {
        if (upload == null || upload.isEmpty()) {
            throw ApiException.badRequest(ErrorCodes.UPLOAD_FAILED, "No file");
        }
        if (upload.getSize() > properties.storage().maxBytes()) {
            throw ApiException.badRequest(ErrorCodes.FILE_TOO_LARGE, "File too large");
        }
        String originalName = cleanName(upload.getOriginalFilename());
        try (InputStream in = upload.getInputStream()) {
            byte[] head = in.readNBytes(HEAD_BYTES);
            String contentType = ContentTypes.sniff(head, originalName);
            if (contentType == null || !allowedTypes.contains(contentType)) {
                throw ApiException.badRequest(ErrorCodes.FILE_TYPE_INVALID, "File type not allowed");
            }
            String storageName = UUID.randomUUID() + ContentTypes.extensionFor(contentType);
            Path target = pathOf(storageName);
            Files.createDirectories(target.getParent());
            try (InputStream full = upload.getInputStream()) {
                Files.copy(full, target, StandardCopyOption.REPLACE_EXISTING);
            }
            long size = Files.size(target);
            if (size > properties.storage().maxBytes()) {
                Files.deleteIfExists(target);
                throw ApiException.badRequest(ErrorCodes.FILE_TOO_LARGE, "File too large");
            }
            var created = db.sql("""
                            INSERT INTO stored_files (storage_name, original_name, content_type, size_bytes,
                                                      visibility, uploaded_by, created_at)
                            VALUES (:storageName, :originalName, :contentType, :size, :visibility, :uploadedBy, :now)
                            RETURNING id, public_id
                            """)
                    .param("storageName", storageName)
                    .param("originalName", originalName)
                    .param("contentType", contentType)
                    .param("size", size)
                    .param("visibility", visibility.name())
                    .param("uploadedBy", uploadedBy)
                    .param("now", SqlTime.now())
                    .query((rs, rowNum) -> Map.entry(rs.getLong("id"), rs.getObject("public_id", UUID.class)))
                    .single();
            return new StoredFile(created.getKey(), created.getValue(), storageName, originalName,
                    contentType, size, visibility, uploadedBy, Instant.now());
        } catch (IOException e) {
            throw new ApiException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR,
                    ErrorCodes.UPLOAD_FAILED, "Could not store the file", null, null);
        }
    }

    public Optional<StoredFile> find(long id) {
        return db.sql(SELECT_FILE + " WHERE id = :id")
                .param("id", id)
                .query(FileStorage::mapFile)
                .optional();
    }

    /** The same file, found by the uuid the outside knows it by (§11). */
    public Optional<StoredFile> findByPublicId(UUID publicId) {
        if (publicId == null) {
            return Optional.empty();
        }
        return db.sql(SELECT_FILE + " WHERE public_id = :publicId")
                .param("publicId", publicId)
                .query(FileStorage::mapFile)
                .optional();
    }

    public StoredFile getByPublicId(UUID publicId) {
        return findByPublicId(publicId).orElseThrow(ApiException::notFound);
    }

    private static final String SELECT_FILE = """
            SELECT id, public_id, storage_name, original_name, content_type, size_bytes, visibility,
                   uploaded_by, created_at
            FROM stored_files""";

    private static StoredFile mapFile(java.sql.ResultSet rs, int rowNum) throws java.sql.SQLException {
        return new StoredFile(
                rs.getLong("id"),
                rs.getObject("public_id", UUID.class),
                rs.getString("storage_name"),
                rs.getString("original_name"),
                rs.getString("content_type"),
                rs.getLong("size_bytes"),
                FileVisibility.valueOf(rs.getString("visibility")),
                rs.getObject("uploaded_by", Long.class),
                rs.getTimestamp("created_at").toInstant());
    }

    public StoredFile get(long id) {
        return find(id).orElseThrow(ApiException::notFound);
    }

    /** The bytes of a stored file. The caller has already decided that this visitor may read it. */
    public byte[] read(StoredFile file) {
        try {
            return Files.readAllBytes(pathOf(file.storageName()));
        } catch (IOException e) {
            throw ApiException.notFound();
        }
    }

    /**
     * Removes a stored file and its row. Used by the retention job when the record the file
     * belonged to is removed; a file that is already gone from the disk is no error.
     */
    @Transactional
    public void delete(long id) {
        Optional<StoredFile> file = find(id);
        if (file.isEmpty()) {
            return;
        }
        db.sql("DELETE FROM stored_files WHERE id = :id").param("id", id).update();
        try {
            Files.deleteIfExists(pathOf(file.get().storageName()));
        } catch (IOException e) {
            throw new IllegalStateException("Could not remove the file of " + id, e);
        }
    }

    public Path pathOf(String storageName) {
        Path resolved = root.resolve(storageName).normalize();
        if (!resolved.startsWith(root)) {
            throw ApiException.notFound();
        }
        return resolved;
    }

    private String cleanName(String name) {
        if (name == null || name.isBlank()) {
            return "bestand";
        }
        String base = name.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1);
        base = base.replaceAll("[\\p{Cntrl}\"'<>|:*?]", "");
        return base.length() > 180 ? base.substring(base.length() - 180) : base;
    }
}
