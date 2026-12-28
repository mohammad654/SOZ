package nl.sozpublishing.api.shop;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Shipping costs per zone and weight. The rates themselves are the client's to confirm; every row
 * carries that flag so the shop can say so out loud.
 */
@Repository
public class ShippingRepository {

    private final JdbcClient db;

    public ShippingRepository(JdbcClient db) {
        this.db = db;
    }

    /** The cheapest rate that still carries this weight to this country. */
    public Optional<ShippingRate> findFor(String country, int weightGrams) {
        return db.sql("""
                        SELECT public_id AS id, zone, max_weight_grams, amount, delivery_days, to_confirm
                        FROM shipping_rates
                        WHERE (:country = ANY (countries) OR countries = '{}')
                          AND max_weight_grams >= :weight
                        ORDER BY (:country = ANY (countries)) DESC, max_weight_grams, amount
                        LIMIT 1
                        """)
                .param("country", country)
                .param("weight", weightGrams)
                .query(ShippingRate.class)
                .optional();
    }

    /** Whether we carry to this country at all, however light the parcel. */
    public boolean serves(String country) {
        return Boolean.TRUE.equals(db.sql("""
                        SELECT EXISTS (SELECT 1 FROM shipping_rates
                                       WHERE :country = ANY (countries) OR countries = '{}')
                        """)
                .param("country", country)
                .query(Boolean.class)
                .single());
    }

    /** Every rate, for the shipping information on the public pages (R5.3). */
    public List<ShippingRate> findAll() {
        return db.sql("""
                        SELECT public_id AS id, zone, max_weight_grams, amount, delivery_days, to_confirm
                        FROM shipping_rates
                        ORDER BY sort_order, max_weight_grams
                        """)
                .query(ShippingRate.class)
                .list();
    }

    public record ShippingRate(
            UUID id,
            String zone,
            int maxWeightGrams,
            BigDecimal amount,
            String deliveryDays,
            boolean toConfirm) {
    }
}
