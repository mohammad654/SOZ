import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AccountApiService } from '../core/api/account-api.service';
import { formatDate, formatMoney, formatNumber } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/** Offers: the codes that are running and the books with a lower price (R6.2, R8.1). */
@Component({
  selector: 'soz-account-offers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'account.nav.offers' | transloco }}</h1>
    <p class="mt-3 measure opacity-85">{{ 'account.offers.intro' | transloco }}</p>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as offers) {
      @if (offers.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'account.offers.empty.title' | transloco"
          [description]="'account.offers.empty.description' | transloco"
        />
      } @else {
        <ul class="mt-8 d-flex flex-column">
          @for (offer of offers; track offer.kind + (offer.code ?? offer.bookSlug)) {
            <li class="d-flex flex-wrap align-items-baseline justify-content-between gap-4 border-bottom border-line py-4">
              @if (offer.kind === 'CODE') {
                <div>
                  <p class="numeric fs-lg" dir="ltr">{{ offer.code }}</p>
                  <p class="fs-sm opacity-70">
                    {{ 'account.offers.percentage' | transloco: { percentage: percent(offer.percentage) } }}
                    @if (offer.endsOn) {
                      · {{ 'account.offers.until' | transloco: { date: date(offer.endsOn) } }}
                    }
                  </p>
                </div>
                <p class="fs-sm opacity-70">{{ 'account.offers.notFixed' | transloco }}</p>
              } @else {
                <div>
                  <a
                    [routerLink]="['/', language.code(), 'books', offer.bookSlug]"
                    class="title-link fs-lg"
                    dir="auto"
                  >{{ offer.bookTitle }}</a>
                  <p class="fs-sm opacity-70">{{ 'account.offers.lowerPrice' | transloco }}</p>
                </div>
                <p class="numeric">
                  {{ money(offer.salePrice) }}
                  <span class="ms-2 fs-sm text-decoration-line-through opacity-60">{{ money(offer.price) }}</span>
                </p>
              }
            </li>
          }
        </ul>
      }
    }
  `,
})
export class AccountOffersPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AccountApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.offers());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('account.nav.offers'),
        path: '/account/offers',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected money(amount: number | null): string {
    return formatMoney(amount, this.language.locale());
  }

  protected percent(value: number | null): string {
    return formatNumber(value, this.language.locale());
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }
}
