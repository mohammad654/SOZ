package nl.sozpublishing.api.shop;

import java.math.BigDecimal;

/** One line of a saved order. The title is copied, so an order stays readable after a rename. */
public record OrderItemRow(
        long id,
        Long bookId,
        String slug,
        String title,
        String language,
        int quantity,
        BigDecimal unitPrice,
        BigDecimal vatRate,
        boolean fixedPrice,
        BigDecimal lineTotal,
        BigDecimal lineVat,
        String coverUrl) {
}
