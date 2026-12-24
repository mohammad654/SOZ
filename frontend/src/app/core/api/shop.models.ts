/** What the shop API answers (§12). Every amount is a number the server worked out. */

export type OrderStatus =
  | 'QUOTE'
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PACKED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUNDED';

export interface OrderLine {
  readonly slug: string | null;
  readonly title: string;
  readonly language: string | null;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly vatRate: number;
  readonly fixedPrice: boolean;
  readonly lineTotal: number;
  readonly coverUrl: string | null;
}

export interface Order {
  readonly number: string | null;
  readonly token: string | null;
  readonly status: OrderStatus;
  readonly email: string | null;
  readonly name: string | null;
  readonly phone: string | null;
  readonly addressLine1: string | null;
  readonly addressLine2: string | null;
  readonly postalCode: string | null;
  readonly city: string | null;
  readonly country: string;
  readonly language: string;
  readonly note: string | null;
  readonly lines: readonly OrderLine[];
  readonly itemsTotal: number;
  readonly discountAmount: number;
  readonly discountCode: string | null;
  readonly shippingAmount: number;
  readonly vatAmount: number;
  readonly total: number;
  readonly currency: string;
  readonly quoteExpiresAt: string | null;
  readonly paymentDueAt: string | null;
  readonly createdAt: string | null;
  readonly paidAt: string | null;
  readonly shippedAt: string | null;
  readonly deliveredAt: string | null;
  readonly trackingCode: string | null;
  readonly carrier: string | null;
  readonly withdrawable: boolean;
  readonly checkoutUrl: string | null;
}

export interface ShippingRate {
  readonly id: number;
  readonly zone: string;
  readonly maxWeightGrams: number;
  readonly amount: number;
  readonly deliveryDays: string | null;
  readonly toConfirm: boolean;
}

export interface WithdrawalFound {
  readonly number: string;
  readonly total: number;
  readonly paidAt: string | null;
  readonly lines: readonly OrderLine[];
}

export interface WithdrawalReceipt {
  readonly number: string;
  readonly confirmedAt: string;
}

export interface TestPaymentView {
  readonly paymentId: string;
  readonly amount: number;
  readonly currency: string;
  readonly status: string;
  readonly orderToken: string | null;
}

export interface QuoteDetails {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly addressLine1: string;
  readonly addressLine2: string;
  readonly postalCode: string;
  readonly city: string;
  readonly country: string;
  readonly note: string;
  readonly discountCode: string;
  readonly website: string;
}
