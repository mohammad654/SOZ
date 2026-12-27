package nl.sozpublishing.api.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Orders, discount codes, shipping rates and withdrawals, for STAFF and OWNER. */
@RestController
@RequestMapping("/api/v1/admin")
@Validated
@PreAuthorize("hasAnyRole('STAFF','OWNER')")
public class AdminShopController {

    private final AdminShopService shop;

    public AdminShopController(AdminShopService shop) {
        this.shop = shop;
    }

    @GetMapping("/orders")
    public PagedResult<AdminDtos.OrderRow> orders(@RequestParam(required = false) String status,
                                                  @RequestParam(required = false) String search,
                                                  @RequestParam(required = false) Integer page,
                                                  @RequestParam(required = false) Integer size,
                                                  @RequestParam(required = false) String sort) {
        return shop.orders(status, search, PageQuery.of(page, size, sort));
    }

    @GetMapping("/orders/counts")
    public List<AdminDtos.StatusCount> orderCounts() {
        return shop.ordersByStatus();
    }

    @GetMapping("/orders/carriers")
    public List<String> carriers() {
        return shop.carriers();
    }

    @GetMapping("/orders/{id}")
    public AdminDtos.OrderDetail order(@PathVariable UUID id) {
        return shop.order(id);
    }

    @PostMapping("/orders/{id}/status")
    public AdminDtos.OrderDetail changeStatus(@PathVariable UUID id,
                                              @RequestBody @Valid AdminRequests.OrderStatusForm form) {
        return shop.changeStatus(id, form);
    }

    /** Removing an order is the owner's alone, and the service keeps a paid one out of it. */
    @DeleteMapping("/orders/{id}")
    @PreAuthorize("hasRole('OWNER')")
    public void delete(@PathVariable UUID id) {
        shop.deleteOrder(id);
    }

    @PostMapping("/orders/{id}/tracking")
    public AdminDtos.OrderDetail setTracking(@PathVariable UUID id,
                                             @RequestBody @Valid AdminRequests.TrackingForm form) {
        return shop.setTracking(id, form);
    }

    @PostMapping("/orders/{id}/refund")
    public AdminDtos.OrderDetail refund(@PathVariable UUID id,
                                        @RequestBody @Valid AdminRequests.RefundForm form) {
        return shop.refund(id, form);
    }

    @GetMapping("/discounts")
    public List<AdminDtos.DiscountRow> discounts() {
        return shop.discounts();
    }

    @PostMapping("/discounts")
    public List<AdminDtos.DiscountRow> createDiscount(@RequestBody @Valid AdminRequests.DiscountForm form) {
        return shop.createDiscount(form);
    }

    @PutMapping("/discounts/{id}")
    public List<AdminDtos.DiscountRow> updateDiscount(@PathVariable @Min(1) long id,
                                                      @RequestBody @Valid AdminRequests.DiscountForm form) {
        return shop.updateDiscount(id, form);
    }

    /** A code that was never used may be cleared away. */
    @DeleteMapping("/discounts/{id}")
    public List<AdminDtos.DiscountRow> deleteDiscount(@PathVariable @Min(1) long id) {
        return shop.deleteDiscount(id);
    }

    @GetMapping("/shipping")
    public List<AdminDtos.ShippingRow> shipping() {
        return shop.shipping();
    }

    @PostMapping("/shipping")
    public List<AdminDtos.ShippingRow> createShipping(@RequestBody @Valid AdminRequests.ShippingForm form) {
        return shop.createShipping(form);
    }

    @PutMapping("/shipping/{id}")
    public List<AdminDtos.ShippingRow> updateShipping(@PathVariable @Min(1) long id,
                                                      @RequestBody @Valid AdminRequests.ShippingForm form) {
        return shop.updateShipping(id, form);
    }

    @GetMapping("/withdrawals")
    public List<AdminDtos.WithdrawalRow> withdrawals(@RequestParam(defaultValue = "false") boolean openOnly) {
        return shop.withdrawals(openOnly);
    }

    @PostMapping("/withdrawals/{id}/handled")
    public List<AdminDtos.WithdrawalRow> handleWithdrawal(
            @PathVariable @Min(1) long id,
            @RequestBody @Valid AdminRequests.MessageHandledForm form) {
        return shop.handleWithdrawal(id, form);
    }
}
