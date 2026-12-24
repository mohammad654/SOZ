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
    <div class="shell max-w-2xl py-12">
      <p class="text-sm opacity-70">
        <a [routerLink]="['/', language.code(), 'cart']" class="underline">
          {{ 'cart.title' | transloco }}
        </a>
        · {{ 'checkout.step' | transloco }}
      </p>
      <h1 class="mt-2">{{ 'checkout.title' | transloco }}</h1>
      <p class="mt-3 measure opacity-85">{{ 'checkout.intro' | transloco }}</p>

      @if (cart.isEmpty()) {
        <p class="mt-8 border border-ink px-4 py-3">{{ 'cart.empty.title' | transloco }}</p>
      } @else {
        <form class="mt-8 flex flex-col gap-5" (ngSubmit)="submit()">
          @if (problem()) {
            <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'form.email' | transloco }}</span>
            <input
              type="email"
              name="email"
              required
              dir="ltr"
              autocomplete="email"
              [(ngModel)]="form.email"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>

          <div class="grid gap-5 md:grid-cols-2">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'form.firstName' | transloco }}</span>
              <input
                name="firstName"
                required
                autocomplete="given-name"
                [(ngModel)]="form.firstName"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'form.lastName' | transloco }}</span>
              <input
                name="lastName"
                required
                autocomplete="family-name"
                [(ngModel)]="form.lastName"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
          </div>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'checkout.address' | transloco }}</span>
            <input
              name="addressLine1"
              required
              autocomplete="street-address"
              [(ngModel)]="form.addressLine1"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">
              {{ 'checkout.address2' | transloco }} ({{ 'form.optional' | transloco }})
            </span>
            <input
              name="addressLine2"
              autocomplete="address-line2"
              [(ngModel)]="form.addressLine2"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>

          <div class="grid gap-5 md:grid-cols-[1fr_2fr]">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'checkout.postalCode' | transloco }}</span>
              <input
                name="postalCode"
                required
                autocomplete="postal-code"
                dir="ltr"
                [(ngModel)]="form.postalCode"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'checkout.city' | transloco }}</span>
              <input
                name="city"
                required
                autocomplete="address-level2"
                [(ngModel)]="form.city"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
          </div>

          <div class="grid gap-5 md:grid-cols-2">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'cart.country' | transloco }}</span>
              <select
                name="country"
                [(ngModel)]="form.country"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              >
                @for (option of countries; track option.code) {
                  <option [value]="option.code">{{ 'country.' + option.code | transloco }}</option>
                }
              </select>
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">
                {{ 'form.phone' | transloco }} ({{ 'form.optional' | transloco }})
              </span>
              <input
                type="tel"
                name="phone"
                dir="ltr"
                autocomplete="tel"
                [(ngModel)]="form.phone"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
          </div>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'cart.discount' | transloco }}</span>
            <input
              name="discountCode"
              dir="ltr"
              [(ngModel)]="form.discountCode"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">
              {{ 'checkout.note' | transloco }} ({{ 'form.optional' | transloco }})
            </span>
            <textarea
              name="note"
              rows="3"
              maxlength="500"
              dir="auto"
              [(ngModel)]="form.note"
              class="w-full border border-line px-3 py-2"
            ></textarea>
          </label>

          <label class="hidden" aria-hidden="true">
            <span>{{ 'form.trap' | transloco }}</span>
            <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" />
          </label>

          <button type="submit" class="min-h-[48px] bg-cloth px-6 py-3 text-gold" [disabled]="busy()">
            {{ 'checkout.submit' | transloco }}
          </button>
          <p class="text-sm opacity-70">{{ 'checkout.noPaymentYet' | transloco }}</p>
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
