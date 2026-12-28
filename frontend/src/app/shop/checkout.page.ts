import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { ShopApiService } from '../core/api/shop-api.service';
import { CartService } from '../core/cart.service';
import { COUNTRIES, DEFAULT_COUNTRY } from '../core/countries';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';

/**
 * Where to send the books. This step makes a quote, not an order: the visitor sees the complete
 * price on its own page first (R5.4), and only there is anything bought.
 */
@Component({
  selector: 'soz-checkout-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe],
  template: `
    <div class="shell section-tight mw-2xl">
      <!-- Thinned word by word, not as a block: opacity carries down the tree and a link
           cannot undo it, which would take its green under the contrast a link owes. -->
      <p class="fs-sm">
        <a [routerLink]="['/', language.code(), 'cart']" class="link">
          {{ 'cart.title' | transloco }}
        </a>
        <span class="opacity-70">· {{ 'checkout.step' | transloco }}</span>
      </p>
      <h1 class="mt-2">{{ 'checkout.title' | transloco }}</h1>
      <p class="mt-3 measure opacity-85">{{ 'checkout.intro' | transloco }}</p>

      @if (cart.isEmpty()) {
        <p class="mt-8 border border-ink px-4 py-3">{{ 'cart.empty.title' | transloco }}</p>
      } @else {
        <form class="card mt-8 d-flex flex-column gap-5 p-6 p-sm-8" (ngSubmit)="submit()">
          @if (problem()) {
            <p class="border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }

          <label class="field-row">
            <span class="form-label">{{ 'form.email' | transloco }}</span>
            <input
              type="email"
              name="email"
              required
              dir="ltr"
              autocomplete="email"
              [(ngModel)]="form.email"
              class="form-control"
            />
          </label>

          <div class="d-grid gap-5 grid-md-2">
            <label class="field-row">
              <span class="form-label">{{ 'form.firstName' | transloco }}</span>
              <input
                name="firstName"
                required
                autocomplete="given-name"
                [(ngModel)]="form.firstName"
                class="form-control"
              />
            </label>
            <label class="field-row">
              <span class="form-label">{{ 'form.lastName' | transloco }}</span>
              <input
                name="lastName"
                required
                autocomplete="family-name"
                [(ngModel)]="form.lastName"
                class="form-control"
              />
            </label>
          </div>

          <label class="field-row">
            <span class="form-label">{{ 'checkout.address' | transloco }}</span>
            <input
              name="addressLine1"
              required
              autocomplete="street-address"
              [(ngModel)]="form.addressLine1"
              class="form-control"
            />
          </label>

          <label class="field-row">
            <span class="form-label">
              {{ 'checkout.address2' | transloco }} ({{ 'form.optional' | transloco }})
            </span>
            <input
              name="addressLine2"
              autocomplete="address-line2"
              [(ngModel)]="form.addressLine2"
              class="form-control"
            />
          </label>

          <div class="d-grid gap-5 grid-md-1-2">
            <label class="field-row">
              <span class="form-label">{{ 'checkout.postalCode' | transloco }}</span>
              <input
                name="postalCode"
                required
                autocomplete="postal-code"
                dir="ltr"
                [(ngModel)]="form.postalCode"
                class="form-control"
              />
            </label>
            <label class="field-row">
              <span class="form-label">{{ 'checkout.city' | transloco }}</span>
              <input
                name="city"
                required
                autocomplete="address-level2"
                [(ngModel)]="form.city"
                class="form-control"
              />
            </label>
          </div>

          <div class="d-grid gap-5 grid-md-2">
            <label class="field-row">
              <span class="form-label">{{ 'cart.country' | transloco }}</span>
              <select
                name="country"
                [(ngModel)]="form.country"
                class="form-select"
              >
                @for (option of countries; track option.code) {
                  <option [value]="option.code">{{ 'country.' + option.code | transloco }}</option>
                }
              </select>
            </label>
            <label class="field-row">
              <span class="form-label">
                {{ 'form.phone' | transloco }} ({{ 'form.optional' | transloco }})
              </span>
              <input
                type="tel"
                name="phone"
                dir="ltr"
                autocomplete="tel"
                [(ngModel)]="form.phone"
                class="form-control"
              />
            </label>
          </div>

          <label class="field-row">
            <span class="form-label">{{ 'cart.discount' | transloco }}</span>
            <input
              name="discountCode"
              dir="ltr"
              [(ngModel)]="form.discountCode"
              class="form-control"
            />
          </label>

          <label class="field-row">
            <span class="form-label">
              {{ 'checkout.note' | transloco }} ({{ 'form.optional' | transloco }})
            </span>
            <textarea
              name="note"
              rows="3"
              maxlength="500"
              dir="auto"
              [(ngModel)]="form.note"
              class="form-control"
            ></textarea>
          </label>

          <label class="d-none" aria-hidden="true">
            <span>{{ 'form.trap' | transloco }}</span>
            <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" />
          </label>

          <button type="submit" class="btn btn-primary" [disabled]="busy()">
            {{ 'checkout.submit' | transloco }}
          </button>
          <p class="fs-sm opacity-70">{{ 'checkout.noPaymentYet' | transloco }}</p>
        </form>
      }
    </div>
  `,
})
export class CheckoutPageComponent {
  protected readonly language = inject(LanguageService);
  protected readonly cart = inject(CartService);
  private readonly shop = inject(ShopApiService);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

  protected readonly countries = COUNTRIES;
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected form = {
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    postalCode: '',
    city: '',
    country: DEFAULT_COUNTRY,
    note: '',
    discountCode: '',
    website: '',
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('checkout.title'),
        path: '/checkout',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected submit(): void {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.shop.createQuote(this.cart.lines(), { ...this.form }).subscribe({
      next: (order) => {
        this.busy.set(false);
        void this.router.navigate(['/', this.language.code(), 'quote', order.token]);
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        this.problem.set(ApiError.from(cause).messageKey);
      },
    });
  }
}
