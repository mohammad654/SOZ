package nl.sozpublishing.api.shop;

import nl.sozpublishing.api.catalogue.BookRepository;
import nl.sozpublishing.api.catalogue.BookRow;
import nl.sozpublishing.api.common.config.SozProperties;
import nl.sozpublishing.api.common.config.TimeConfig;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.money.Money;
import nl.sozpublishing.api.common.storage.FileUrls;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Turns a basket of book ids into money (§9). The browser sends ids, quantities, a country and
 * maybe a discount code; everything else is decided here.
 */
@Component
public class QuoteCalculator {

    private final BookRepository books;
    private final ShippingRepository shipping;
    private final DiscountRepository discounts;
    private final SozProperties properties;

    public QuoteCalculator(BookRepository books, ShippingRepository shipping,
                           DiscountRepository discounts, SozProperties properties) {
        this.books = books;
        this.shipping = shipping;
        this.discounts = discounts;
        this.properties = properties;
    }

    public PricedOrder price(List<ShopRequests.CartLine> items, String country, String discountCode,
                             String language) {
        Map<UUID, Integer> wanted = merge(items);
        List<BookRow> rows = books.findAllByPublicIds(List.copyOf(wanted.keySet()));
        Map<UUID, BookRow> byId = new LinkedHashMap<>();
        for (BookRow row : rows) {
            byId.put(row.publicId(), row);
        }

        Optional<DiscountRepository.Discount> discount = discounts.findUsable(
                discountCode, LocalDate.now(TimeConfig.DUTCH_ZONE));
        if (discountCode != null && !discountCode.isBlank() && discount.isEmpty()) {
            throw ApiException.badRequest(ErrorCodes.DISCOUNT_INVALID, "Unknown or expired discount code");
        }

        List<PricedLine> lines = new ArrayList<>();
        BigDecimal itemsTotal = Money.ZERO;
        BigDecimal discountTotal = Money.ZERO;
        BigDecimal vatTotal = Money.ZERO;
        BigDecimal highestVatRate = BigDecimal.ZERO;
        int weight = 0;

        for (Map.Entry<UUID, Integer> entry : wanted.entrySet()) {
            BookRow book = byId.get(entry.getKey());
            if (book == null || !book.isPublished()) {
                throw ApiException.badRequest(ErrorCodes.VALIDATION_FAILED,
                        "Book " + entry.getKey() + " cannot be ordered");
            }
            int quantity = entry.getValue();
            BigDecimal unitPrice = book.effectivePrice();
            BigDecimal gross = Money.times(unitPrice, quantity);
            BigDecimal lineDiscount = discount.isPresent() && !book.fixedPrice()
                    ? Money.percentageOf(gross, discount.get().percentage())
                    : Money.ZERO;
            BigDecimal lineTotal = Money.cents(gross.subtract(lineDiscount));
            BigDecimal lineVat = Money.vatInside(lineTotal, book.vatRate());

            lines.add(new PricedLine(
                    book.id(),
                    book.slug(),
                    book.title().in(language),
                    book.title().languageUsedFor(language),
                    book.language(),
                    quantity,
                    unitPrice,
                    book.vatRate(),
                    book.fixedPrice(),
                    gross,
                    lineDiscount,
                    lineTotal,
                    lineVat,
                    book.weightGrams(),
                    book.stock(),
                    FileUrls.publicFile(book.coverFileId())));

            itemsTotal = itemsTotal.add(gross);
            discountTotal = discountTotal.add(lineDiscount);
            vatTotal = vatTotal.add(lineVat);
            weight += book.weightGrams() * quantity;
            if (book.vatRate().compareTo(highestVatRate) > 0) {
                highestVatRate = book.vatRate();
            }
        }

        String shippingCountry = country == null || country.isBlank()
                ? properties.shop().defaultCountry()
                : country.toUpperCase();
        ShippingRepository.ShippingRate rate = shipping.findFor(shippingCountry, weight)
                .orElseThrow(() -> noRateFor(shippingCountry));

        BigDecimal payableItems = Money.cents(itemsTotal.subtract(discountTotal));
        BigDecimal freeFrom = properties.shop().freeShippingFrom();
        boolean free = freeFrom != null && payableItems.compareTo(freeFrom) >= 0;
        BigDecimal shippingAmount = free ? Money.ZERO : Money.cents(rate.amount());
        if (Money.isPositive(shippingAmount)) {
            vatTotal = vatTotal.add(Money.vatInside(shippingAmount, highestVatRate));
        }

        return new PricedOrder(
                List.copyOf(lines),
                Money.cents(itemsTotal),
                Money.cents(discountTotal),
                discount.map(DiscountRepository.Discount::code).orElse(null),
                shippingAmount,
                Money.cents(vatTotal),
                Money.cents(payableItems.add(shippingAmount)),
                weight,
                shippingCountry,
                rate.zone(),
                rate.deliveryDays(),
                rate.toConfirm(),
                free);
    }

    /**
     * Two different answers: we do not carry to that country at all, or the basket is heavier
     * than the heaviest rate. The visitor can act on the second one, so it says so.
     */
    private ApiException noRateFor(String country) {
        return shipping.serves(country)
                ? ApiException.badRequest(ErrorCodes.SHIPPING_TOO_HEAVY,
                        "The basket is heavier than the heaviest shipping rate")
                : ApiException.badRequest(ErrorCodes.SHIPPING_UNAVAILABLE,
                        "No shipping rate for " + country);
    }

    /** The same book twice in the basket is one line, so the quote reads like a receipt. */
    private Map<UUID, Integer> merge(List<ShopRequests.CartLine> items) {
        Map<UUID, Integer> wanted = new LinkedHashMap<>();
        for (ShopRequests.CartLine line : items) {
            wanted.merge(line.bookId(), line.quantity(), Integer::sum);
        }
        wanted.replaceAll((id, quantity) -> Math.min(quantity, 99));
        return wanted;
    }
}
