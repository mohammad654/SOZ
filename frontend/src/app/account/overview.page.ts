import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AccountApiService } from '../core/api/account-api.service';
import { formatDate, formatDateTime, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';
import { IsolatePipe } from '../core/i18n/i18n.pipes';

/** The reader's own front page: what is open, what is coming, and the way to everything else. */
@Component({
  selector: 'soz-account-overview-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent, IsolatePipe],
  template: `
    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as overview) {
      <h1>{{ 'account.overview.title' | transloco: { name: overview.name | bidi } }}</h1>

      <ul class="mt-8 d-grid gap-6 grid-sm-2 grid-lg-4">
        @for (tile of tiles(overview); track tile.key) {
          <li class="border-top border-2 border-ink pt-3">
            <p class="numeric fs-3xl">{{ tile.value }}</p>
            <p class="mt-1 fs-sm opacity-80">{{ 'account.overview.' + tile.key | transloco }}</p>
          </li>
        }
      </ul>

      @if (overview.latestOrder; as order) {
        <section class="mt-12">
          <h2>{{ 'account.overview.latestOrder' | transloco }}</h2>
          <div class="card mt-3 d-flex flex-row flex-wrap align-items-baseline justify-content-between gap-4 p-5">
            <div>
              <p class="numeric" dir="ltr">{{ order.number }}</p>
              <p class="fs-sm opacity-70">{{ date(order.createdAt) }}</p>
            </div>
            <p>{{ 'orderStatus.' + order.status | transloco }}</p>
            <p class="numeric">{{ money(order.total) }}</p>
            <a [routerLink]="['/', language.code(), 'order', order.token]" class="link">
              {{ 'account.overview.openOrder' | transloco }}
            </a>
          </div>
        </section>
      }

      @if (overview.nextEvents.length > 0) {
        <section class="mt-12">
          <h2>{{ 'account.nav.invitations' | transloco }}</h2>
          <ul class="mt-3 d-flex flex-column">
            @for (event of overview.nextEvents; track event.slug) {
              <li class="d-flex flex-wrap column-gap-6 row-gap-1 border-bottom border-line py-3">
                <span class="numeric w-44 flex-shrink-0 opacity-70">{{ dateTime(event.eventAt) }}</span>
                <a
                  [routerLink]="['/', language.code(), 'news', event.slug]"
                  class="title-link"
                  dir="auto"
                >{{ event.title }}</a>
                @if (event.place) {
                  <span class="opacity-70">{{ event.place }}</span>
                }
              </li>
            }
          </ul>
        </section>
      }
    }
  `,
})
export class AccountOverviewPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AccountApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.overview());

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('account.nav.overview'), path: '/account', noindex: true },
      this.language.code(),
    );
  }

  protected tiles(overview: {
    openOrders: number;
    paidOrders: number;
    favourites: number;
    reviews: number;
  }): readonly { key: string; value: number }[] {
    return [
      { key: 'openOrders', value: overview.openOrders },
      { key: 'paidOrders', value: overview.paidOrders },
      { key: 'favourites', value: overview.favourites },
      { key: 'reviews', value: overview.reviews },
    ];
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }
}
