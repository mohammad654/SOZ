package nl.sozpublishing.api.finance;

import nl.sozpublishing.api.common.money.Money;

import java.math.BigDecimal;

/** Copies and amounts from the sales ledger. A refund is a negative row, so these may shrink. */
public record SalesTotals(int copies, BigDecimal gross, BigDecimal vat, BigDecimal net) {

    public static final SalesTotals NOTHING =
            new SalesTotals(0, Money.ZERO, Money.ZERO, Money.ZERO);

    public SalesTotals {
        gross = gross == null ? Money.ZERO : Money.cents(gross);
        vat = vat == null ? Money.ZERO : Money.cents(vat);
        net = net == null ? Money.ZERO : Money.cents(net);
    }

    public SalesTotals plus(SalesTotals other) {
        return new SalesTotals(
                copies + other.copies,
                gross.add(other.gross),
                vat.add(other.vat),
                net.add(other.net));
    }
}
