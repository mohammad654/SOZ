package nl.sozpublishing.api.shop;

import java.math.BigDecimal;

/**
 * One line of a quote or an order, priced by the server.
 *
 * <p>{@code unitPrice} is the price on the book page. {@code grossBeforeDiscount} is that price
 * times the quantity, and {@code lineTotal} is what the visitor really pays for this line, with the
 * discount already taken off. A book with a fixed price (D-09) never gets a discount, so for those
 * lines the two amounts are the same.
 */
public record PricedLine(
        long bookId,
        String slug,
        String title,
        String titleLanguage,
        String language,
        int quantity,
        BigDecimal unitPrice,
        BigDecimal vatRate,
        boolean fixedPrice,
        BigDecimal grossBeforeDiscount,
        BigDecimal discount,
        BigDecimal lineTotal,
        BigDecimal lineVat,
        int weightGrams,
        int stock,
        String coverUrl) {
}
