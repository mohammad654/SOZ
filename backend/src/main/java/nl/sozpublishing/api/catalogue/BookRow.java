package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.text.LocalizedText;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * A book as it comes out of the database, with every text still in all its languages. {@code id}
 * links the tables; {@code publicId} is the only id an answer ever carries (§11).
 */
public record BookRow(
        long id,
        UUID publicId,
        String slug,
        /** The key the demo catalogue is kept by; null for a book that was entered by hand. */
        String sku,
        String language,
        LocalizedText title,
        LocalizedText subtitle,
        LocalizedText summaryShort,
        LocalizedText summaryLong,
        LocalizedText metaDescription,
        Integer pages,
        String format,
        String binding,
        String isbn,
        LocalDate publishedOn,
        BigDecimal price,
        BigDecimal salePrice,
        BigDecimal vatRate,
        boolean fixedPrice,
        int stock,
        int weightGrams,
        String status,
        boolean featured,
        UUID coverFileId,
        UUID previewPdfFileId,
        /** The title in Latin letters, for a title that is written in another script. */
        String titleLatin,
        String publisher,
        String edition,
        String ageGroup,
        /** The script of this book runs right to left; the page around it does not. */
        boolean rtl,
        List<String> tags,
        Integer widthMm,
        Integer heightMm,
        Integer spineMm,
        String shippingInfo,
        String coverAltText,
        boolean isNew,
        /** Demo figures from the demo catalogue. They are not made from real reviews. */
        BigDecimal demoRating,
        Integer demoReviewsCount) {

    /** What the visitor may pay today: the sale price when there is one. */
    public BigDecimal effectivePrice() {
        return salePrice != null ? salePrice : price;
    }

    public boolean isPublished() {
        return "PUBLISHED".equals(status);
    }

    public boolean isOrderable() {
        return isPublished() && stock > 0;
    }

    /** The size on the shelf, as a reader reads it: width by height. */
    public String size() {
        if (widthMm == null || heightMm == null) {
            return null;
        }
        return centimetres(widthMm) + " \u00d7 " + centimetres(heightMm) + " cm";
    }

    private String centimetres(int millimetres) {
        return millimetres % 10 == 0
                ? String.valueOf(millimetres / 10)
                : millimetres / 10 + "." + millimetres % 10;
    }

    public String availability() {
        if ("COMING_SOON".equals(status)) {
            return "COMING_SOON";
        }
        return stock > 0 ? "IN_STOCK" : "SOLD_OUT";
    }
}
