import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  Order,
  QuoteDetails,
  ShippingRate,
  TestPaymentView,
  WithdrawalFound,
  WithdrawalReceipt,
} from './shop.models';
import { CartLine } from '../cart.service';
import { LanguageService } from '../i18n/language.service';

/** Everything the shop asks the server. The browser never sends a price (§9.4). */
@Injectable({ providedIn: 'root' })
export class ShopApiService {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);

  /** What the basket costs, as often as the page likes; nothing is saved. */
  price(lines: readonly CartLine[], country: string, discountCode: string | null): Observable<Order> {
    return this.api.post<Order>('/public/cart/price', {
      items: lines.map((line) => ({ bookId: line.bookId, quantity: line.quantity })),
      country,
      discountCode: discountCode || null,
      language: this.language.code(),
    });
  }

  createQuote(lines: readonly CartLine[], details: QuoteDetails): Observable<Order> {
    return this.api.post<Order>('/public/quotes', {
      items: lines.map((line) => ({ bookId: line.bookId, quantity: line.quantity })),
      ...details,
      discountCode: details.discountCode || null,
      language: this.language.code(),
    });
  }

  quote(token: string): Observable<Order> {
    return this.api.get<Order>(`/public/quotes/${encodeURIComponent(token)}`);
  }

  placeOrder(token: string, method: string | null): Observable<Order> {
    return this.api.post<Order>(`/public/quotes/${encodeURIComponent(token)}/order`, {
      method,
      agreed: true,
    });
  }

  order(token: string): Observable<Order> {
    return this.api.get<Order>(`/public/orders/${encodeURIComponent(token)}`);
  }

  payAgain(token: string, method: string | null): Observable<Order> {
    return this.api.post<Order>(`/public/orders/${encodeURIComponent(token)}/pay`, null, {
      method: method ?? null,
    });
  }

  shippingRates(): Observable<readonly ShippingRate[]> {
    return this.api.get<ShippingRate[]>('/public/shipping-rates');
  }

  checkWithdrawal(orderNumber: string, email: string): Observable<WithdrawalFound> {
    return this.api.post<WithdrawalFound>('/public/withdrawals/check', { orderNumber, email });
  }

  confirmWithdrawal(
    orderNumber: string,
    email: string,
    reason: string,
  ): Observable<WithdrawalReceipt> {
    return this.api.post<WithdrawalReceipt>('/public/withdrawals', {
      orderNumber,
      email,
      reason,
      confirmed: true,
    });
  }

  /** Only on this laptop: the local test gateway's own page (guardrail 4). */
  testPayment(paymentId: string): Observable<TestPaymentView> {
    return this.api.get<TestPaymentView>(`/public/test-payments/${encodeURIComponent(paymentId)}`);
  }

  decideTestPayment(paymentId: string, outcome: string): Observable<TestPaymentView> {
    return this.api.post<TestPaymentView>(
      `/public/test-payments/${encodeURIComponent(paymentId)}`,
      null,
      { outcome },
    );
  }
}
