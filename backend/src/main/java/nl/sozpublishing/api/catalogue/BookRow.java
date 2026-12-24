package nl.sozpublishing.api.catalogue;

import nl.sozpublishing.api.common.text.LocalizedText;

import java.math.BigDecimal;
import java.time.LocalDate;

/** A book as it comes out of the database, with every text still in all its languages. */
public record BookRow(
        long id,
        String slug,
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
        Long coverFileId,
        Long previewPdfFileId) {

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

    public String availability() {
        if ("COMING_SOON".equals(status)) {
            return "COMING_SOON";
        }
        return stock > 0 ? "IN_STOCK" : "SOLD_OUT";
    }
}
