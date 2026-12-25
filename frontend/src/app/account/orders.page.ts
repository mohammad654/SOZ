import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AccountApiService } from '../core/api/account-api.service';
import { formatDate, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** My orders, with the step each one is at and the tracking code when there is one (R6.2). */
@Component({
  selector: 'soz-account-orders-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink,
    TranslocoPipe,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe],
  template: `
    <h1>{{ 'account.nav.orders' | transloco }}</h1>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as page) {
      @if (page.items.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'account.orders.empty.title' | transloco"
          [description]="'account.orders.empty.description' | transloco"
        />
      } @else {
        <table class="soz-table mt-8 w-100">
          <caption class="visually-hidden">{{ 'account.nav.orders' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'account.orders.number' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'account.orders.date' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'account.orders.status' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'cart.total' | transloco }}</th>
              <th scope="col"><span class="visually-hidden">{{ 'action.open' | transloco }}</span></th>
            </tr>
          </thead>
          <tbody>
            @for (order of page.items; track order.number) {
              <tr>
                <td class="numeric" dir="ltr">{{ order.number }}</td>
                <td>{{ date(order.createdAt) }}</td>
                <td>
                  {{ 'orderStatus.' + order.status | transloco }}
                  @if (order.trackingCode) {
                    <span class="d-block fs-sm opacity-70" dir="ltr">
                      {{ order.carrier }} · {{ order.trackingCode }}
                    </span>
                  }
                </td>
                <td class="numeric text-end">{{ money(order.total) }}</td>
                <td class="text-end">
                  <a [routerLink]="['/', language.code(), 'order', order.token]" class="link">
                    {{ 'action.open' | transloco }}
                  </a>
                </td>
              </tr>
            }
          </tbody>
        </table>

        @if (page.totalPages > 1) {
          <soz-pager
            class="mt-10 d-block"
            [page]="page.page"
            [totalPages]="page.totalPages"
            [label]="'state.pager' | transloco"
            [previousLabel]="'action.previous' | transloco"
            [nextLabel]="'action.next' | transloco"
            [positionLabel]="
              'state.pagePosition' | transloco: { page: page.page + 1 | num, total: page.totalPages | num }
            "
            (goTo)="goTo($event)"
          />
        }
      }
    }
  `,
})
export class AccountOrdersPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AccountApiService);
  private readonly transloco = inject(TranslocoService);
  private readonly page = signal(0);

  protected readonly result = load(() => this.api.orders(this.page()));

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('account.nav.orders'),
        path: '/account/orders',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }
}
