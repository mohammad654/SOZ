package nl.sozpublishing.api.common.demo;

import nl.sozpublishing.api.catalogue.SearchText;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.db.Json;
import nl.sozpublishing.api.common.storage.ContentTypes;
import nl.sozpublishing.api.common.storage.FileStorage;
import nl.sozpublishing.api.common.storage.ImageSizes;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Reads the 60 demo books of {@code soz-demo-books/books.json} into the catalogue, with their
 * authors, genres and three pictures each. It runs after {@link DemoDataLoader}, only when
 * {@code soz.demo-data} is true, and only over the books it owns: every row it writes carries a
 * {@code sku} of its own and {@code is_demo_data}. Running it again updates those rows and makes
 * no second copy of anything; the stock of a book is written once, when the book is first added,
 * so an order that lowered it is never undone. All sixty are read and checked before the
 * first one is written, and one unusable book stops the whole import without saving anything.
 */
@Component
public class DemoBookImporter {

    private static final Logger log = LoggerFactory.getLogger(DemoBookImporter.class);

    /** Where the pictures live inside the storage folder, so they can be found and removed. */
    private static final String STORAGE_PREFIX = "demo-books/";

    /**
     * The gallery of a book, in the order a buyer wants to see it: the cover first, then the
     * book as it is printed, and the back with the blurb last.
     */
    private static final String[] IMAGE_KINDS = {"FRONT_COVER", "MOCKUP", "BACK_COVER"};
    private static final String[] IMAGE_FIELDS = {"cover_image", "mockup_image", "back_cover_image"};

    /**
     * The shelf each genre of the demo data belongs on. The slugs are the ones V2 and V6 already
     * created: the demo catalogue adds no genre of its own.
     */
    private static final Map<String, String> GENRE_SLUGS = Map.ofEntries(
            Map.entry("Roman", "roman"),
            Map.entry("Novel", "roman"),
            Map.entry("رواية (Novel)", "roman"),
            Map.entry("Helbest (Poetry)", "poezie"),
            Map.entry("شعر (Poetry)", "poezie"),
            Map.entry("Poëzie", "poezie"),
            Map.entry("Poetry", "poezie"),
            Map.entry("Çîrok (Short Stories)", "kortverhaal"),
            Map.entry("قصص قصيرة (Short Stories)", "kortverhaal"),
            Map.entry("قصص (Stories)", "kortverhaal"),
            Map.entry("Korte verhalen", "kortverhaal"),
            Map.entry("Short Stories", "kortverhaal"),
            Map.entry("Pirtûka Zarokan (Children)", "kinderboek"),
            Map.entry("كتاب أطفال (Children)", "kinderboek"),
            Map.entry("Kinderboek", "kinderboek"),
            Map.entry("Children's Book", "kinderboek"),
            Map.entry("Bîranîn (Memoir)", "biografie"),
            Map.entry("سيرة ذاتية (Memoir)", "biografie"),
            Map.entry("سيرة (Biography)", "biografie"),
            Map.entry("Memoires", "biografie"),
            Map.entry("Memoires & essays", "biografie"),
            Map.entry("Memoir", "biografie"),
            Map.entry("Dîrok û Çand (History & Culture)", "geschiedenis"),
            Map.entry("تاريخ (History)", "geschiedenis"),
            Map.entry("Familiegeschiedenis", "geschiedenis"),
            Map.entry("Ceribandin (Essays)", "essay"),
            Map.entry("مقالات (Essays)", "essay"),
            Map.entry("Essays", "essay"),
            Map.entry("Felsefe (Philosophy)", "filosofie"),
            Map.entry("Filosofie", "filosofie"),
            Map.entry("Interviews & cultuur", "interviews"));

    /** What {@code format} in the demo data is called in the catalogue. */
    private static final Map<String, String> BINDINGS =
            Map.of("Paperback", "PAPERBACK", "Hardcover", "HARDCOVER");

    private final SozProperties properties;
    private final JdbcClient db;
    private final FileStorage files;
    private final Json json;
    private final ObjectMapper mapper;

    public DemoBookImporter(SozProperties properties, JdbcClient db, FileStorage files, Json json,
                            ObjectMapper mapper) {
        this.properties = properties;
        this.db = db;
        this.files = files;
        this.json = json;
        this.mapper = mapper;
    }

    // After DemoDataLoader (@Order(5)): that one needs an empty database, this one does not care.
    @EventListener(ApplicationReadyEvent.class)
    @Order(6)
    @Transactional
    public void importWhenAsked() {
        if (!properties.demoData()) {
            return;
        }
        Path folder = Path.of(properties.demoBooksDir()).toAbsolutePath().normalize();
        Path source = folder.resolve("books.json");
        if (!Files.isRegularFile(source)) {
            log.info("No demo books imported: {} is not there", source);
            return;
        }
        JsonNode books = read(source).path("books");
        if (!books.isArray() || books.isEmpty()) {
            throw new IllegalStateException("The demo books file holds no books: " + source);
        }
        check(books, folder);
        int added = 0;
        for (JsonNode book : books) {
            try {
                added += importBook(book, folder) ? 1 : 0;
            } catch (Exception e) {
                throw new IllegalStateException(problem(book, e.getMessage()), e);
            }
        }
        log.info("Demo books: {} read, {} added, the rest updated. Everything in them is invented.",
                books.size(), added);
    }

    private JsonNode read(Path source) {
        try {
            return mapper.readTree(Files.readString(source));
        } catch (Exception e) {
            throw new IllegalStateException("Could not read the demo books of " + source, e);
        }
    }

    /**
     * Reads every book before any of them is written: a missing field, an unknown genre or a
     * picture that is not on the disk is found here, and the database is never touched. The
     * message names the book and the field, so the demo data can be mended in one go.
     */
    private void check(JsonNode books, Path folder) {
        Set<String> skus = new HashSet<>();
        for (JsonNode book : books) {
            try {
                String sku = require(book, "sku");
                if (!skus.add(sku)) {
                    throw new IllegalStateException("sku appears twice in the file");
                }
                require(book, "slug");
                require(book, "language_code");
                require(book, "title");
                require(book, "author");
                binding(require(book, "format"));
                shelfOf(require(book, "genre"));
                if (decimal(book, "price_eur") == null) {
                    throw new IllegalStateException("price_eur is missing");
                }
                for (String field : IMAGE_FIELDS) {
                    String relative = text(book, field);
                    if (relative != null && !relative.isBlank() && !Files.isRegularFile(picture(folder, relative))) {
                        throw new IllegalStateException(field + " points at a picture that is not there");
                    }
                }
            } catch (Exception e) {
                throw new IllegalStateException(problem(book, e.getMessage()), e);
            }
        }
    }

    private String problem(JsonNode book, String message) {
        String sku = text(book, "sku");
        return "Demo book " + (sku == null || sku.isBlank() ? "without a sku" : sku) + ": " + message;
    }

    /** @return true when this book was new, false when it was already there and was updated. */
    private boolean importBook(JsonNode book, Path folder) {
        String sku = require(book, "sku");
        long authorId = authorOf(book);
        long genreId = genreOf(require(book, "genre"));

        // A sale is an old price that is higher than what the book costs today (§9).
        BigDecimal priceInData = decimal(book, "price_eur");
        if (priceInData == null) {
            throw new IllegalStateException("price_eur is missing");
        }
        BigDecimal compareAt = decimal(book, "compare_at_price_eur");
        boolean onSale = compareAt != null && compareAt.compareTo(priceInData) > 0;
        BigDecimal price = onSale ? compareAt : priceInData;
        BigDecimal salePrice = onSale ? priceInData : null;

        JsonNode size = book.path("dimensions_cm");
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("sku", sku);
        values.put("slug", bookSlug(require(book, "slug"), sku));
        values.put("language", require(book, "language_code"));
        values.put("title", jsonText(require(book, "language_code"), require(book, "title")));
        values.put("summaryShort", jsonText(require(book, "language_code"), text(book, "short_description")));
        values.put("summaryLong", jsonText(require(book, "language_code"), text(book, "long_description")));
        values.put("titleLatin", text(book, "title_transliteration"));
        values.put("pages", integer(book, "pages"));
        values.put("binding", binding(require(book, "format")));
        values.put("isbn", text(book, "isbn13"));
        values.put("isbnIsDemo", book.path("isbn_is_demo").asBoolean(false));
        values.put("publishedOn", date(book, "publication_date"));
        values.put("price", price);
        values.put("salePrice", salePrice);
        values.put("weightGrams", integer(book, "weight_g"));
        values.put("widthMm", millimetres(size, "width"));
        values.put("heightMm", millimetres(size, "length"));
        values.put("spineMm", millimetres(size, "height"));
        values.put("publisher", text(book, "publisher"));
        values.put("edition", text(book, "edition"));
        values.put("ageGroup", text(book, "age_group"));
        values.put("rtl", book.path("rtl").asBoolean(false));
        values.put("tags", String.join(",", strings(book.path("tags"))));
        values.put("shippingInfo", text(book, "shipping_info"));
        values.put("coverAltText", text(book, "cover_alt_text"));
        values.put("featured", book.path("featured").asBoolean(false));
        values.put("isNew", book.path("is_new").asBoolean(false));
        values.put("demoRating", decimal(book, "rating"));
        values.put("demoReviewsCount", integer(book, "reviews_count"));
        values.put("searchText", SearchText.forBook(
                require(book, "title") + " " + value(book, "title_transliteration"),
                require(book, "author") + " " + value(book, "author_transliteration"),
                text(book, "isbn13"),
                value(book, "genre")));

        Optional<Long> known = db.sql("SELECT id FROM books WHERE sku = :sku")
                .param("sku", sku)
                .query(Long.class)
                .optional();
        long bookId = known.isPresent() ? update(known.get(), values) : insert(values, integer(book, "stock"));

        db.sql("DELETE FROM book_authors WHERE book_id = :book").param("book", bookId).update();
        db.sql("INSERT INTO book_authors (book_id, author_id, role, sort_order) VALUES (:book, :author, 'AUTHOR', 0)")
                .param("book", bookId)
                .param("author", authorId)
                .update();
        db.sql("DELETE FROM book_genres WHERE book_id = :book").param("book", bookId).update();
        db.sql("INSERT INTO book_genres (book_id, genre_id) VALUES (:book, :genre)")
                .param("book", bookId)
                .param("genre", genreId)
                .update();

        addImages(bookId, book, folder);
        return known.isEmpty();
    }

    private long insert(Map<String, Object> values, Integer stock) {
        Long id = db.sql("""
                        INSERT INTO books (sku, slug, language, title, summary_short, summary_long, title_latin,
                                           pages, binding, isbn, isbn_is_demo, published_on, price, sale_price,
                                           weight_grams, width_mm, height_mm, spine_mm, publisher, edition,
                                           age_group, rtl, tags, shipping_info, cover_alt_text, featured, is_new,
                                           demo_rating, demo_reviews_count, search_text, stock, status,
                                           is_demo_data)
                        VALUES (:sku, :slug, :language, CAST(:title AS jsonb), CAST(:summaryShort AS jsonb),
                                CAST(:summaryLong AS jsonb), :titleLatin, :pages, :binding, :isbn, :isbnIsDemo,
                                :publishedOn, :price, :salePrice, :weightGrams, :widthMm, :heightMm, :spineMm,
                                :publisher, :edition, :ageGroup, :rtl,
                                COALESCE(string_to_array(NULLIF(:tags, ''), ','), '{}'),
                                :shippingInfo, :coverAltText,
                                :featured, :isNew, :demoRating, :demoReviewsCount, :searchText, :stock,
                                'PUBLISHED', true)
                        RETURNING id
                        """)
                .params(values)
                .param("stock", stock == null ? 0 : stock)
                .query(Long.class)
                .single();
        if (stock != null && stock > 0) {
            // Stock always equals the sum of its movements, so the first copies are a movement too.
            db.sql("""
                            INSERT INTO stock_movements (book_id, quantity, reason, note)
                            VALUES (:book, :quantity, 'INITIAL', 'Demo: first print run')
                            """)
                    .param("book", id)
                    .param("quantity", stock)
                    .update();
        }
        return id;
    }

    /** Everything but the stock: that is the shop's business once the book exists. */
    private long update(long id, Map<String, Object> values) {
        db.sql("""
                        UPDATE books
                        SET slug = :slug, language = :language, title = CAST(:title AS jsonb),
                            summary_short = CAST(:summaryShort AS jsonb),
                            summary_long = CAST(:summaryLong AS jsonb), title_latin = :titleLatin,
                            pages = :pages, binding = :binding, isbn = :isbn, isbn_is_demo = :isbnIsDemo,
                            published_on = :publishedOn, price = :price, sale_price = :salePrice,
                            weight_grams = :weightGrams, width_mm = :widthMm, height_mm = :heightMm,
                            spine_mm = :spineMm, publisher = :publisher, edition = :edition,
                            age_group = :ageGroup, rtl = :rtl,
                            tags = COALESCE(string_to_array(NULLIF(:tags, ''), ','), '{}'),
                            shipping_info = :shippingInfo,
                            cover_alt_text = :coverAltText, featured = :featured, is_new = :isNew,
                            demo_rating = :demoRating, demo_reviews_count = :demoReviewsCount,
                            search_text = :searchText, is_demo_data = true, updated_at = now()
                        WHERE id = :id
                        """)
                .params(values)
                .param("id", id)
                .update();
        return id;
    }

    /** The author of this book, by name: the same writer is never added twice. */
    private long authorOf(JsonNode book) {
        String name = require(book, "author");
        String latin = text(book, "author_transliteration");
        String bio = text(book, "author_bio");
        Optional<Long> known = db.sql("SELECT id FROM authors WHERE name = :name")
                .param("name", name)
                .query(Long.class)
                .optional();
        if (known.isPresent()) {
            db.sql("""
                            UPDATE authors
                            SET name_latin = coalesce(:latin, name_latin), published = true, updated_at = now()
                            WHERE id = :id
                            """)
                    .param("latin", latin)
                    .param("id", known.get())
                    .update();
            return known.get();
        }
        return db.sql("""
                        INSERT INTO authors (slug, name, name_latin, bio, languages, published, sort_name,
                                             is_demo_data)
                        VALUES (:slug, :name, :latin, CAST(:bio AS jsonb),
                                COALESCE(string_to_array(NULLIF(:languages, ''), ','), '{}'),
                                true, :sortName, true)
                        RETURNING id
                        """)
                .param("slug", authorSlug(latin == null ? name : latin, require(book, "sku")))
                .param("name", name)
                .param("latin", latin)
                .param("bio", jsonText("en", bio))
                .param("languages", require(book, "language_code"))
                .param("sortName", latin == null ? name : latin)
                .query(Long.class)
                .single();
    }

    /** The shelf a genre of the demo data belongs on, without asking the database. */
    private String shelfOf(String label) {
        String slug = GENRE_SLUGS.get(label);
        if (slug == null) {
            throw new IllegalStateException("genre \"" + label + "\" has no shelf");
        }
        return slug;
    }

    private long genreOf(String label) {
        String slug = shelfOf(label);
        return db.sql("SELECT id FROM genres WHERE slug = :slug")
                .param("slug", slug)
                .query(Long.class)
                .optional()
                .orElseThrow(() -> new IllegalStateException("The genre " + slug + " is not in the database"));
    }

    /**
     * The three pictures of a book, in gallery order. Each one is copied into the storage folder
     * under its own name, so a second run finds it and copies nothing, and each one gets a 400 px
     * and an 800 px version beside it for the lists and the gallery.
     */
    private void addImages(long bookId, JsonNode book, Path folder) {
        String title = require(book, "title");
        Long cover = null;
        for (int index = 0; index < IMAGE_KINDS.length; index++) {
            String relative = text(book, IMAGE_FIELDS[index]);
            if (relative == null || relative.isBlank()) {
                continue;
            }
            Picture picture = storedFile(folder, relative);
            if (cover == null) {
                cover = picture.fileId();
            }
            db.sql("""
                            INSERT INTO book_images (book_id, kind, file_id, small_file_id, medium_file_id,
                                                     alt_text, sort_order)
                            VALUES (:book, :kind, :file, :small, :medium, :alt, :sort)
                            ON CONFLICT (book_id, kind)
                            DO UPDATE SET file_id = excluded.file_id, small_file_id = excluded.small_file_id,
                                          medium_file_id = excluded.medium_file_id,
                                          alt_text = excluded.alt_text, sort_order = excluded.sort_order
                            """)
                    .param("book", bookId)
                    .param("kind", IMAGE_KINDS[index])
                    .param("file", picture.fileId())
                    .param("small", picture.smallFileId())
                    .param("medium", picture.mediumFileId())
                    .param("alt", altText(IMAGE_KINDS[index], book, title))
                    .param("sort", index)
                    .update();
        }
        if (cover != null) {
            db.sql("UPDATE books SET cover_file_id = :file WHERE id = :id")
                    .param("file", cover)
                    .param("id", bookId)
                    .update();
        }
    }

    /** What a reader hears instead of the picture. The front carries the text of the demo data. */
    private String altText(String kind, JsonNode book, String title) {
        return switch (kind) {
            case "BACK_COVER" -> "Back cover of " + title;
            case "MOCKUP" -> title + " shown as a printed book";
            default -> {
                String written = text(book, "cover_alt_text");
                yield written == null || written.isBlank() ? "Cover of " + title : written;
            }
        };
    }

    /** One picture of the gallery, with the two smaller versions that hang beside it. */
    private record Picture(long fileId, Long smallFileId, Long mediumFileId) {
    }

    /**
     * One picture in the storage folder, with the name it has in the demo data. The row is the
     * key: when it is already there the bytes are left alone and the smaller versions with them.
     */
    private Picture storedFile(Path folder, String relative) {
        String storageName = STORAGE_PREFIX + relative;
        Optional<Picture> known = db.sql("""
                        SELECT f.id,
                               (SELECT s.id FROM stored_files s WHERE s.storage_name = :small)  AS small_id,
                               (SELECT m.id FROM stored_files m WHERE m.storage_name = :medium) AS medium_id
                        FROM stored_files f WHERE f.storage_name = :name
                        """)
                .param("name", storageName)
                .param("small", ImageSizes.nameFor(storageName, ImageSizes.SMALL_WIDTH))
                .param("medium", ImageSizes.nameFor(storageName, ImageSizes.MEDIUM_WIDTH))
                .query((rs, rowNum) -> new Picture(rs.getLong("id"),
                        rs.getObject("small_id", Long.class),
                        rs.getObject("medium_id", Long.class)))
                .optional();
        Path source = picture(folder, relative);
        if (known.isPresent()) {
            Picture there = known.get();
            // A picture stored before the two smaller sizes existed gets them on the next run.
            if (there.smallFileId() != null && there.mediumFileId() != null) {
                return there;
            }
            return new Picture(there.fileId(),
                    there.smallFileId() != null
                            ? there.smallFileId()
                            : smallerVersion(source, storageName, ImageSizes.SMALL_WIDTH),
                    there.mediumFileId() != null
                            ? there.mediumFileId()
                            : smallerVersion(source, storageName, ImageSizes.MEDIUM_WIDTH));
        }
        if (!Files.isRegularFile(source)) {
            throw new IllegalStateException("the picture " + relative + " is not there");
        }
        try {
            byte[] head;
            try (java.io.InputStream in = Files.newInputStream(source)) {
                head = in.readNBytes(64);
            }
            String contentType = ContentTypes.sniff(head, source.getFileName().toString());
            if (contentType == null || !ContentTypes.IMAGES.contains(contentType)) {
                throw new IllegalStateException("the picture " + relative + " is not an image");
            }
            Path target = files.pathOf(storageName);
            Files.createDirectories(target.getParent());
            Files.copy(source, target, StandardCopyOption.REPLACE_EXISTING);
            long fileId = saveRow(storageName, source.getFileName().toString(), contentType, Files.size(target));
            return new Picture(fileId,
                    smallerVersion(source, storageName, ImageSizes.SMALL_WIDTH),
                    smallerVersion(source, storageName, ImageSizes.MEDIUM_WIDTH));
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("could not store the picture " + relative, e);
        }
    }

    /**
     * A smaller version of a picture beside it. A picture that is already that narrow keeps only
     * its own size: nothing is ever enlarged, and the gallery then points at the original.
     */
    private Long smallerVersion(Path source, String storageName, int width) {
        Optional<byte[]> bytes = ImageSizes.scaled(source, width);
        if (bytes.isEmpty()) {
            return null;
        }
        String name = ImageSizes.nameFor(storageName, width);
        try {
            long size = ImageSizes.writeTo(files.pathOf(name), bytes.get());
            return saveRow(name, java.nio.file.Path.of(name).getFileName().toString(), "image/png", size);
        } catch (Exception e) {
            throw new IllegalStateException("could not store the " + width + " px version of " + storageName, e);
        }
    }

    private long saveRow(String storageName, String originalName, String contentType, long size) {
        return db.sql("""
                        INSERT INTO stored_files (storage_name, original_name, content_type, size_bytes,
                                                  visibility)
                        VALUES (:name, :original, :type, :size, 'PUBLIC')
                        RETURNING id
                        """)
                .param("name", storageName)
                .param("original", originalName)
                .param("type", contentType)
                .param("size", size)
                .query(Long.class)
                .single();
    }

    /** A picture of the demo folder, and never a path that climbs out of it. */
    private Path picture(Path folder, String relative) {
        Path source = folder.resolve(relative).normalize();
        if (!source.startsWith(folder)) {
            throw new IllegalStateException("the picture " + relative + " lies outside the demo folder");
        }
        return source;
    }

    /**
     * The address of a book. The older demo rows of {@code demo-data.sql} share the shop with these
     * sixty, and one slug is in both; then the sku keeps the two apart. Only the row of this very
     * sku is left out of the question, and those older rows carry no sku at all, so importing a
     * second time gives the same address again.
     */
    private String bookSlug(String wanted, String sku) {
        Boolean taken = db.sql("SELECT EXISTS (SELECT 1 FROM books WHERE slug = :slug AND sku IS DISTINCT FROM :sku)")
                .param("slug", wanted)
                .param("sku", sku)
                .query(Boolean.class)
                .single();
        return Boolean.TRUE.equals(taken) ? wanted + "-" + sku.toLowerCase(Locale.ROOT) : wanted;
    }

    /** A web address for a name that may be written in Arabic; then the sku keeps it unique. */
    private String authorSlug(String name, String sku) {
        String slug = java.text.Normalizer.normalize(name.toLowerCase(Locale.ROOT), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        String wanted = slug.isBlank() ? sku.toLowerCase(Locale.ROOT) : slug;
        Boolean taken = db.sql("SELECT EXISTS (SELECT 1 FROM authors WHERE slug = :slug)")
                .param("slug", wanted)
                .query(Boolean.class)
                .single();
        return Boolean.TRUE.equals(taken) ? wanted + "-" + sku.toLowerCase(Locale.ROOT) : wanted;
    }

    private String binding(String format) {
        String binding = BINDINGS.get(format);
        if (binding == null) {
            throw new IllegalStateException("Unknown format \"" + format + "\"");
        }
        return binding;
    }

    /** A text of the demo data, kept in the language of the book itself (§8). */
    private String jsonText(String language, String value) {
        if (value == null || value.isBlank()) {
            return "{}";
        }
        return json.write(Map.of(language, value));
    }

    private List<String> strings(JsonNode array) {
        List<String> values = new ArrayList<>();
        array.forEach(item -> values.add(item.asString()));
        return values;
    }

    private Integer millimetres(JsonNode size, String field) {
        JsonNode value = size.path(field);
        return value.isNumber() ? (int) Math.round(value.asDouble() * 10) : null;
    }

    private String require(JsonNode book, String field) {
        String value = text(book, field);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(field + " is missing");
        }
        return value;
    }

    private String text(JsonNode book, String field) {
        JsonNode value = book.path(field);
        return value.isMissingNode() || value.isNull() ? null : value.asString();
    }

    private String value(JsonNode book, String field) {
        String text = text(book, field);
        return text == null ? "" : text;
    }

    private Integer integer(JsonNode book, String field) {
        JsonNode value = book.path(field);
        return value.isNumber() ? value.asInt() : null;
    }

    private BigDecimal decimal(JsonNode book, String field) {
        JsonNode value = book.path(field);
        return value.isNumber() ? new BigDecimal(value.asString()) : null;
    }

    private LocalDate date(JsonNode book, String field) {
        String value = text(book, field);
        return value == null || value.isBlank() ? null : LocalDate.parse(value);
    }
}
