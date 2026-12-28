package nl.sozpublishing.api.admin;

import nl.sozpublishing.api.common.audit.AuditActions;
import nl.sozpublishing.api.common.audit.AuditService;
import nl.sozpublishing.api.common.db.PublicIds;
import nl.sozpublishing.api.common.error.ApiException;
import nl.sozpublishing.api.common.error.ErrorCodes;
import nl.sozpublishing.api.common.page.PageQuery;
import nl.sozpublishing.api.common.page.PagedResult;
import nl.sozpublishing.api.common.security.CurrentUser;
import nl.sozpublishing.api.common.security.SozPrincipal;
import nl.sozpublishing.api.shop.OrderItemRow;
import nl.sozpublishing.api.shop.OrderRepository;
import nl.sozpublishing.api.shop.OrderRow;
import nl.sozpublishing.api.shop.OrderService;
import nl.sozpublishing.api.shop.SalesLedger;
import nl.sozpublishing.api.shop.ShopMails;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Orders, discount codes, shipping rates and withdrawals. A status only moves along the road of
 * §10, and a refund writes a negative row in the sales ledger instead of changing an old one.
 */
@Service
public class AdminShopService {

    /** Which status may follow which, for staff. The payment steps are not in here. */
    private static final Map<String, List<String>> NEXT = Map.of(
            "QUOTE", List.of("CANCELLED"),
            "PENDING_PAYMENT", List.of("CANCELLED"),
            "PAID", List.of("PACKED", "REFUNDED"),
            "PACKED", List.of("SHIPPED", "REFUNDED"),
            "SHIPPED", List.of("DELIVERED", "REFUNDED"),
            "DELIVERED", List.of("REFUNDED"));

    private static final Map<String, String> TIME_COLUMN = Map.of(
            "PACKED", "packed_at",
            "SHIPPED", "shipped_at",
            "DELIVERED", "delivered_at",
            "CANCELLED", "cancelled_at",
            "REFUNDED", "refunded_at");

    private final AdminShopRepository shop;
    private final OrderRepository orders;
    private final OrderService orderService;
    private final SalesLedger ledger;
    private final ShopMails mails;
    private final AuditService audit;
    private final CurrentUser currentUser;
    private final PublicIds publicIds;

    public AdminShopService(AdminShopRepository shop, OrderRepository orders, OrderService orderService,
                            SalesLedger ledger, ShopMails mails, AuditService audit,
                            CurrentUser currentUser, PublicIds publicIds) {
        this.shop = shop;
        this.orders = orders;
        this.orderService = orderService;
        this.ledger = ledger;
        this.mails = mails;
        this.audit = audit;
        this.currentUser = currentUser;
        this.publicIds = publicIds;
    }

    // ---------------------------------------------------------------- orders

    public PagedResult<AdminDtos.OrderRow> orders(String status, String search, PageQuery paging) {
        String wantedStatus = blankToNull(status);
        String wantedSearch = blankToNull(search);
        long total = shop.countOrders(wantedStatus, wantedSearch);
        if (total == 0) {
            return PagedResult.empty(paging);
        }
        return PagedResult.of(shop.orders(wantedStatus, wantedSearch, paging), paging, total);
    }

    /** How many orders stand in each status, for the row of counts above the list. */
    public List<AdminDtos.StatusCount> ordersByStatus() {
        return shop.ordersByStatus();
    }

    /** The carriers used before, for the choice on the order screen. */
    public List<String> carriers() {
        return shop.carriers();
    }

    public AdminDtos.OrderDetail order(UUID publicId) {
        return orderDetail(internalId(publicId));
    }

    /**
     * The bigint behind the random id staff sent. An id that belongs to no order finds nothing,
     * so the answer is the same 404 as for an order somebody else may not see (§11).
     */
    private long internalId(UUID publicId) {
        return orders.idOfPublicId(publicId).orElseThrow(ApiException::notFound);
    }

    private AdminDtos.OrderDetail orderDetail(long id) {
        AdminDtos.OrderRow row = shop.order(id).orElseThrow(ApiException::notFound);
        AdminShopRepository.OrderExtras extras = shop.orderExtras(id).orElseThrow(ApiException::notFound);
        return new AdminDtos.OrderDetail(
                row,
                extras.addressLine1(),
                extras.addressLine2(),
                extras.postalCode(),
                extras.city(),
                extras.phone(),
                extras.note(),
                extras.language(),
                extras.itemsTotal(),
                extras.shippingAmount(),
                extras.discountAmount(),
                extras.vatAmount(),
                extras.discountCode(),
                extras.quoteExpiresAt(),
                extras.paymentDueAt(),
                extras.paidAt(),
                extras.shippedAt(),
                extras.deliveredAt(),
                extras.refundedAt(),
                shop.lines(id),
                shop.payments(id),
                NEXT.getOrDefault(row.status(), List.of()));
    }

    /** One step along the road of §10. Anything else is refused, also when it is sent by hand. */
    @Transactional
    public AdminDtos.OrderDetail changeStatus(UUID publicId, AdminRequests.OrderStatusForm form) {
        long id = internalId(publicId);
        OrderRow order = orders.findById(id).orElseThrow(ApiException::notFound);
        String wanted = form.status();
        if (!NEXT.getOrDefault(order.status(), List.of()).contains(wanted)) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID,
                    "An order with status " + order.status() + " cannot become " + wanted);
        }
        if ("REFUNDED".equals(wanted)) {
            return refundOrder(id, new AdminRequests.RefundForm(form.note()));
        }
        if (!orders.markStatus(id, wanted, TIME_COLUMN.get(wanted), List.of(order.status()))) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID, "The order moved on meanwhile");
        }
        if ("CANCELLED".equals(wanted)) {
            orderService.returnStock(order);
            mails.orderCancelled(order);
        }
        if ("SHIPPED".equals(wanted)) {
            mails.orderShipped(orders.findById(id).orElseThrow(ApiException::notFound));
        }
        recordOrder(id, AuditActions.ORDER_STATUS, Map.of(
                "from", order.status(), "to", wanted, "note", noteOf(form.note())));
        return orderDetail(id);
    }

    /**
     * Removing an order for good, which only the owner may do (§11) and only while no money
     * has been taken: a paid order keeps its row, its invoice and its trail, and is refunded
     * instead (§9). The copies go back to stock first, and the audit line is written before
     * the row disappears.
     */
    @Transactional
    public void deleteOrder(UUID publicId) {
        long id = internalId(publicId);
        OrderRow order = orders.findById(id).orElseThrow(ApiException::notFound);
        if (order.isPaid()) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID,
                    "A paid order is kept; refund it instead of removing it");
        }
        orderService.returnStock(order);
        recordOrder(id, AuditActions.ORDER_DELETED,
                Map.of("number", order.number(), "status", order.status()));
        if (!shop.deleteUnpaid(id)) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID, "That order was paid meanwhile");
        }
    }

    @Transactional
    public AdminDtos.OrderDetail setTracking(UUID publicId, AdminRequests.TrackingForm form) {
        long id = internalId(publicId);
        OrderRow order = orders.findById(id).orElseThrow(ApiException::notFound);
        orders.setTracking(id, form.carrier(), form.trackingCode());
        recordOrder(id, AuditActions.ORDER_STATUS, Map.of(
                "carrier", form.carrier(), "tracking", form.trackingCode(), "status", order.status()));
        return orderDetail(id);
    }

    /**
     * A refund never changes a sales row: it adds negative rows, so the ledger keeps every step
     * (§9.5). The copies come back into stock once.
     */
    @Transactional
    public AdminDtos.OrderDetail refund(UUID publicId, AdminRequests.RefundForm form) {
        return refundOrder(internalId(publicId), form);
    }

    private AdminDtos.OrderDetail refundOrder(long id, AdminRequests.RefundForm form) {
        OrderRow order = orders.findById(id).orElseThrow(ApiException::notFound);
        if (!order.isPaid()) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID, "That order was never paid");
        }
        if (order.refundedAt() != null) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID, "That order is already refunded");
        }
        List<OrderItemRow> items = orders.itemsOf(id);
        if (!orders.markStatus(id, "REFUNDED", "refunded_at",
                List.of("PAID", "PACKED", "SHIPPED", "DELIVERED"))) {
            throw ApiException.conflict(ErrorCodes.ORDER_STATE_INVALID, "The order moved on meanwhile");
        }
        ledger.recordRefund(order, items, blankToNull(form.note()));
        orderService.returnStock(order);
        mails.orderRefunded(order);
        recordOrder(id, AuditActions.ORDER_REFUNDED, Map.of(
                "amount", order.total().toPlainString(), "note", noteOf(form.note())));
        return orderDetail(id);
    }

    // ---------------------------------------------------------------- discounts and shipping

    public List<AdminDtos.DiscountRow> discounts() {
        return shop.discounts();
    }

    @Transactional
    public List<AdminDtos.DiscountRow> createDiscount(AdminRequests.DiscountForm form) {
        try {
            shop.insertDiscount(form);
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "That code already exists");
        }
        return shop.discounts();
    }

    @Transactional
    public List<AdminDtos.DiscountRow> updateDiscount(UUID publicId, AdminRequests.DiscountForm form) {
        long id = publicIds.require("discount_codes", publicId);
        try {
            shop.updateDiscount(id, form);
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "That code already exists");
        }
        return shop.discounts();
    }

    /**
     * A code goes only when it was never used; one that stands in an order's history is switched
     * off instead, so the order keeps its reason for the amount (§6).
     */
    @Transactional
    public List<AdminDtos.DiscountRow> deleteDiscount(UUID publicId) {
        long id = publicIds.require("discount_codes", publicId);
        int used = shop.discountUses(id).orElseThrow(ApiException::notFound);
        if (used > 0) {
            throw ApiException.conflict(ErrorCodes.IN_USE, "That code was used; switch it off instead");
        }
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), AuditActions.DISCOUNT_DELETED, "discount", id, Map.of());
        shop.deleteDiscount(id);
        return shop.discounts();
    }

    public List<AdminDtos.ShippingRow> shipping() {
        return shop.shipping();
    }

    @Transactional
    public List<AdminDtos.ShippingRow> createShipping(AdminRequests.ShippingForm form) {
        try {
            shop.insertShipping(form);
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "That zone and weight already exist");
        }
        return shop.shipping();
    }

    @Transactional
    public List<AdminDtos.ShippingRow> updateShipping(UUID publicId, AdminRequests.ShippingForm form) {
        long id = publicIds.require("shipping_rates", publicId);
        try {
            shop.updateShipping(id, form);
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict(ErrorCodes.CONFLICT, "That zone and weight already exist");
        }
        return shop.shipping();
    }

    // ---------------------------------------------------------------- withdrawals

    public List<AdminDtos.WithdrawalRow> withdrawals(boolean openOnly) {
        return shop.withdrawals(openOnly);
    }

    @Transactional
    public List<AdminDtos.WithdrawalRow> handleWithdrawal(UUID publicId,
                                                          AdminRequests.MessageHandledForm form) {
        long id = publicIds.require("withdrawals", publicId);
        SozPrincipal me = currentUser.require();
        shop.handleWithdrawal(id, me.id(), blankToNull(form.note()));
        audit.record(me.id(), me.email(), AuditActions.WITHDRAWAL, "withdrawal", id,
                Map.of("handled", true));
        return shop.withdrawals(false);
    }

    // ---------------------------------------------------------------- helpers

    private void recordOrder(long id, String action, Map<String, Object> detail) {
        SozPrincipal me = currentUser.require();
        audit.record(me.id(), me.email(), action, "order", id, detail);
    }

    private String noteOf(String note) {
        return note == null || note.isBlank() ? "-" : note;
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
