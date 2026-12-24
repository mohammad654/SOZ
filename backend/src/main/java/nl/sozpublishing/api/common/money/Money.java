package nl.sozpublishing.api.common.money;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Every amount in the application passes through here, so rounding happens in one place and in one way:
 * half up, to cents, once per line (§9.2). Never a double, never a float.
 */
public final class Money {

    public static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private Money() {
    }

    /** An amount as it is stored and shown: two decimals, rounded half up. */
    public static BigDecimal cents(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal times(BigDecimal unitPrice, int quantity) {
        return cents(unitPrice.multiply(BigDecimal.valueOf(quantity)));
    }

    /** The amount without VAT: price including VAT ÷ (1 + rate ÷ 100), per §9.3. */
    public static BigDecimal withoutVat(BigDecimal amountIncludingVat, BigDecimal vatRate) {
        BigDecimal divisor = BigDecimal.ONE.add(vatRate.divide(HUNDRED, 6, RoundingMode.HALF_UP));
        return cents(amountIncludingVat.divide(divisor, 6, RoundingMode.HALF_UP));
    }

    /** The VAT inside an amount that already includes it. */
    public static BigDecimal vatInside(BigDecimal amountIncludingVat, BigDecimal vatRate) {
        return cents(amountIncludingVat.subtract(withoutVat(amountIncludingVat, vatRate)));
    }

    public static BigDecimal percentageOf(BigDecimal amount, BigDecimal percentage) {
        return cents(amount.multiply(percentage).divide(HUNDRED, 6, RoundingMode.HALF_UP));
    }

    public static boolean isPositive(BigDecimal amount) {
        return amount != null && amount.compareTo(BigDecimal.ZERO) > 0;
    }
}
