package nl.sozpublishing.api.shop;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

/**
 * What the browser may send about an order. It never sends a price: the server sets every amount
 * and ignores anything that looks like one (§9.4).
 */
public final class ShopRequests {

    private ShopRequests() {
    }

    /** One line of the basket: which book, how many. */
    public record CartLine(
            @NotNull UUID bookId,
            @Min(1) @Max(99) int quantity) {
    }

    /** Step one of R5.4: the visitor asks what the order would cost. */
    public record QuoteRequest(
            @NotEmpty @Size(max = 50) @Valid List<CartLine> items,
            @NotBlank @Email @Size(max = 254) String email,
            @Size(max = 80) String firstName,
            @Size(max = 80) String lastName,
            @Size(max = 40) String phone,
            @Size(max = 120) String addressLine1,
            @Size(max = 120) String addressLine2,
            @Size(max = 16) String postalCode,
            @Size(max = 80) String city,
            @Size(max = 2) String country,
            @Size(max = 5) String language,
            @Size(max = 500) String note,
            @Size(max = 40) String discountCode,
            @Size(max = 0, message = "invalid") String website) {
    }

    /** Step two: the visitor turns the quote into an order and pays. */
    public record PlaceOrderRequest(
            @Size(max = 40) String method,
            boolean agreed) {
    }

    /** Step one of the withdrawal (D-10): order number and email, nothing more. */
    public record WithdrawalCheck(
            @NotBlank @Size(max = 40) String orderNumber,
            @NotBlank @Email @Size(max = 254) String email) {
    }

    /** Step two: the visitor confirms, and only then is anything saved. */
    public record WithdrawalConfirm(
            @NotBlank @Size(max = 40) String orderNumber,
            @NotBlank @Email @Size(max = 254) String email,
            @Size(max = 500) String reason,
            boolean confirmed) {
    }
}
