package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.storage.FileStorage;
import nl.sozpublishing.api.common.storage.FileVisibility;
import nl.sozpublishing.api.common.storage.StoredFile;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.imageio.ImageIO;
import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * "Look inside" (R5.2). Staff upload a PDF and choose which pages a visitor may see. Those
 * pages are rendered here to watermarked images; the PDF itself never leaves the server and no
 * address returns it, or any page that was not chosen.
 */
@Service
public class PreviewService {

    private static final int DPI = 110;
    private static final int MAX_PAGES = 15;

    private final JdbcClient db;
    private final FileStorage storage;

    public PreviewService(JdbcClient db, FileStorage storage) {
        this.db = db;
        this.storage = storage;
    }

    /**
     * Renders the chosen pages and replaces whatever preview the book had. Page numbers are
     * what a reader would call them: the first page is 1.
     */
    @Transactional
    public List<Integer> generate(long bookId, List<Integer> pageNumbers, long staffUserId) {
        Optional<Long> book = db.sql("SELECT id FROM books WHERE id = :id")
                .param("id", bookId)
                .query(Long.class)
                .optional();
        if (book.isEmpty()) {
            throw ApiException.notFound();
        }
        Long pdfFileId = db.sql("SELECT preview_pdf_file_id FROM books WHERE id = :id")
                .param("id", bookId)
                .query(Long.class)
                .optional()
                .orElse(null);
        if (pdfFileId == null) {
            throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED, "This book has no preview PDF");
        }
        List<Integer> wanted = pageNumbers.stream().filter(page -> page > 0).distinct().sorted()
                .limit(MAX_PAGES).toList();
        if (wanted.isEmpty()) {
            removeAll(bookId);
            return List.of();
        }

        StoredFile pdf = storage.get(pdfFileId);
        byte[] bytes = storage.read(pdf);
        removeAll(bookId);

        try (PDDocument document = Loader.loadPDF(bytes)) {
            PDFRenderer renderer = new PDFRenderer(document);
            for (int pageNumber : wanted) {
                if (pageNumber > document.getNumberOfPages()) {
                    continue;
                }
                BufferedImage image = renderer.renderImageWithDPI(pageNumber - 1, DPI, ImageType.RGB);
                byte[] png = toWatermarkedPng(image);
                long fileId = storeImage(png, bookId, pageNumber, staffUserId);
                db.sql("""
                                INSERT INTO book_preview_pages (book_id, page_number, image_file_id, sort_order)
                                VALUES (:bookId, :page, :file, :sort)
                                """)
                        .param("bookId", bookId)
                        .param("page", pageNumber)
                        .param("file", fileId)
                        .param("sort", pageNumber)
                        .update();
            }
        } catch (Exception e) {
            throw ApiException.badRequest(ErrorCodes.UPLOAD_FAILED, "The PDF could not be read");
        }
        return db.sql("SELECT page_number FROM book_preview_pages WHERE book_id = :id ORDER BY page_number")
                .param("id", bookId)
                .query(Integer.class)
                .list();
    }

    /** The image of one chosen page, or nothing. A page that was not chosen does not exist here. */
    public Optional<byte[]> imageOf(String bookSlug, int pageNumber) {
        return db.sql("""
                        SELECT p.image_file_id
                        FROM book_preview_pages p
                        JOIN books b ON b.id = p.book_id
                        WHERE b.slug = :slug AND b.status IN ('PUBLISHED', 'COMING_SOON')
                          AND p.page_number = :page
                        """)
                .param("slug", bookSlug)
                .param("page", pageNumber)
                .query(Long.class)
                .optional()
                .map(fileId -> storage.read(storage.get(fileId)));
    }

    private void removeAll(long bookId) {
        db.sql("""
                        DELETE FROM stored_files
                        WHERE id IN (SELECT image_file_id FROM book_preview_pages WHERE book_id = :id)
                        """)
                .param("id", bookId)
                .update();
        db.sql("DELETE FROM book_preview_pages WHERE book_id = :id").param("id", bookId).update();
    }

    private long storeImage(byte[] png, long bookId, int pageNumber, long staffUserId) throws Exception {
        String storageName = UUID.randomUUID() + ".png";
        Path target = storage.pathOf(storageName);
        Files.createDirectories(target.getParent());
        Files.write(target, png);
        return db.sql("""
                        INSERT INTO stored_files (storage_name, original_name, content_type, size_bytes,
                                                  visibility, uploaded_by)
                        VALUES (:name, :original, 'image/png', :size, :visibility, :by)
                        RETURNING id
                        """)
                .param("name", storageName)
                .param("original", "preview-" + bookId + "-" + pageNumber + ".png")
                .param("size", (long) png.length)
                .param("visibility", FileVisibility.PRIVATE.name())
                .param("by", staffUserId)
                .query(Long.class)
                .single();
    }

    /** A diagonal watermark across the page, so a screenshot is of no use as a copy. */
    private byte[] toWatermarkedPng(BufferedImage page) throws Exception {
        Graphics2D graphics = page.createGraphics();
        graphics.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        graphics.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 0.18f));
        graphics.setColor(new Color(20, 17, 15));
        int size = Math.max(28, page.getWidth() / 14);
        graphics.setFont(new Font(Font.SERIF, Font.BOLD, size));
        AffineTransform original = graphics.getTransform();
        graphics.rotate(Math.toRadians(-30), page.getWidth() / 2.0, page.getHeight() / 2.0);
        String text = "Soz Publishing — inkijkexemplaar";
        int textWidth = graphics.getFontMetrics().stringWidth(text);
        for (int y = -page.getHeight(); y < page.getHeight() * 2; y += size * 5) {
            for (int x = -page.getWidth(); x < page.getWidth() * 2; x += textWidth + size * 3) {
                graphics.drawString(text, x, y);
            }
        }
        graphics.setTransform(original);
        graphics.dispose();

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(page, "png", out);
        return out.toByteArray();
    }
}
