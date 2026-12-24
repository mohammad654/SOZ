package nl.sozpublishing.api.shop;

import java.math.BigDecimal;
import java.util.List;

/**
 * A complete price for a basket: every line, the shipping, the discount and the total, all worked
 * out by the server. {@code itemsTotal − discountAmount + shippingAmount = total}, and every amount
 * already includes VAT (D-08).
 */
public record PricedOrder(
        List<PricedLine> lines,
        BigDecimal itemsTotal,
        BigDecimal discountAmount,
        String discountCode,
        BigDecimal shippingAmount,
        BigDecimal vatAmount,
        BigDecimal total,
        int weightGrams,
        String country,
        String shippingZone,
        String deliveryDays,
        boolean shippingToConfirm,
        boolean freeShipping) {

    public int totalCopies() {
        return lines.stream().mapToInt(PricedLine::quantity).sum();
    }
}
