import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, Injectable, PLATFORM_ID, effect, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { PublicApiService } from './api/public-api.service';
import { Order } from './api/shop.models';
import { ConsentService } from './consent.service';

/** The window once Google Analytics has been asked for. */
interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
}

const SENT_PURCHASES_KEY = 'soz-purchases-sent';

/**
 * Google Analytics, and nothing before consent (D-16). Without a yes the script is never asked
 * for, no identifier is written and no event leaves the browser. A purchase is counted once per
 * order, so a refresh of the order page does not count it twice.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly document = inject(DOCUMENT);
  private readonly consent = inject(ConsentService);
  private readonly publicApi = inject(PublicApiService);
  private readonly router = inject(Router);
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private measurementId = '';
  private started = false;

  /** Called once by the application shell; the effect waits for the visitor's choice. */
  watchConsent(): void {
    effect(() => {
      if (this.consent.analyticsAllowed()) {
        this.start();
      }
    });
  }

  /** A finished order, as GA4 wants it: one transaction with its lines. */
  purchase(order: Order): void {
    if (!order.number || this.alreadySent(order.number)) {
      return;
    }
    const sent = this.send('purchase', {
      transaction_id: order.number,
      value: order.total,
      currency: order.currency,
      shipping: order.shippingAmount,
      tax: order.vatAmount,
      coupon: order.discountCode ?? undefined,
      items: order.lines.map((line, index) => ({
        item_id: line.slug ?? `line-${index + 1}`,
        item_name: line.title,
        price: line.unitPrice,
        quantity: line.quantity,
      })),
    });
    if (sent) {
      this.remember(order.number);
    }
  }

  private start(): void {
    const view = this.view();
    if (this.started || !view) {
      return;
    }
    this.started = true;
    this.publicApi.config().subscribe({
      next: (config) => {
        if (!config.analyticsId) {
          return;
        }
        this.measurementId = config.analyticsId;
        this.loadScript(config.analyticsId);
        this.followPages();
      },
      // Counting visitors is never a reason to break a page.
      error: () => undefined,
    });
  }

  private loadScript(id: string): void {
    const script = this.document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    this.document.head.appendChild(script);
    this.push(['js', new Date()]);
    this.push(['config', id, { send_page_view: false, anonymize_ip: true }]);
    this.pageView(this.router.url);
  }

  /** One page view per route, because a single-page site loads the page only once. */
  private followPages(): void {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.pageView(event.urlAfterRedirects));
  }

  private pageView(path: string): void {
    this.send('page_view', { page_path: path, page_title: this.document.title });
  }

  private send(name: string, params: Record<string, unknown>): boolean {
    if (!this.measurementId || !this.consent.analyticsAllowed()) {
      return false;
    }
    this.push(['event', name, params]);
    return true;
  }

  private push(entry: unknown[]): void {
    const view = this.view();
    if (!view) {
      return;
    }
    const layer = (view.dataLayer ??= []);
    layer.push(entry);
  }

  private alreadySent(orderNumber: string): boolean {
    return this.sentPurchases().includes(orderNumber);
  }

  private remember(orderNumber: string): void {
    const all = [...this.sentPurchases(), orderNumber].slice(-20);
    try {
      this.view()?.sessionStorage.setItem(SENT_PURCHASES_KEY, JSON.stringify(all));
    } catch {
      // A browser without storage simply counts the order again; that is the smaller problem.
    }
  }

  private sentPurchases(): string[] {
    try {
      const raw = this.view()?.sessionStorage.getItem(SENT_PURCHASES_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }

  /** On the server nothing is loaded and nothing is sent. */
  private view(): AnalyticsWindow | null {
    if (!this.inBrowser) {
      return null;
    }
    return (this.document.defaultView as AnalyticsWindow | null) ?? null;
  }
}
