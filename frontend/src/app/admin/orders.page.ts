import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatDate, formatMoney } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** Every order, newest first, with the filter staff use most: what still has to go out. */
@Component({
  selector: 'soz-admin-orders-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule,
    RouterLink,
    TranslocoPipe,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe],
  template: `
    <h1>{{ 'admin.nav.orders' | transloco }}</h1>

    <form class="mt-6 flex flex-wrap items-end gap-4" (ngSubmit)="apply()">
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'admin.order.status' | transloco }}</span>
        <select name="status" [(ngModel)]="statusDraft" class="min-h-[44px] border border-line px-3 py-2">
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (value of statuses; track value) {
            <option [value]="value">{{ 'orderStatus.' + value | transloco }}</option>
          }
        </select>
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{{ 'admin.filter.search' | transloco }}</span>
        <input name="search" [(ngModel)]="searchDraft" class="min-h-[44px] border border-line px-3 py-2" />
      </label>
      <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2 text-paper">
        {{ 'admin.filter.apply' | transloco }}
      </button>
    </form>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as paged) {
      @if (paged.items.length === 0) {
        <soz-empty-state
          class="mt-8 block"
          [title]="'admin.order.empty.title' | transloco"
          [description]="'admin.order.empty.description' | transloco"
        />
      } @else {
        <table class="soz-table mt-8 w-full">
          <caption class="sr-only">{{ 'admin.nav.orders' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'admin.order.number' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.order.customer' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.order.status' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.order.total' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.order.placed' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (order of paged.items; track order.id) {
              <tr>
                <td>
                  <a
                    [routerLink]="['/', language.code(), 'admin', 'orders', order.id]"
                    class="underline"
                    dir="ltr"
                  >{{ order.number }}</a>
                </td>
                <td>
                  {{ order.name }}
                  <span class="block text-sm opacity-70" dir="ltr">{{ order.email }}</span>
                </td>
                <td>{{ 'orderStatus.' + order.status | transloco }}</td>
                <td class="numeric text-end">{{ money(order.total) }}</td>
                <td>{{ date(order.createdAt) }}</td>
              </tr>
            }
          </tbody>
        </table>

        <soz-pager
          class="mt-8 block"
          [page]="paged.page"
          [totalPages]="paged.totalPages"
          [label]="'state.pager' | transloco"
          [previousLabel]="'action.previous' | transloco"
          [nextLabel]="'action.next' | transloco"
          [positionLabel]="
            'state.pagePosition' | transloco: { page: paged.page + 1 | num, total: paged.totalPages | num }
          "
          (goTo)="goTo($event)"
        />
      }
    }
  `,
})
export class AdminOrdersPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly statuses = [
    'QUOTE',
    'PENDING_PAYMENT',
    'PAID',
    'PACKED',
    'SHIPPED',
    'DELIVERED',
    'CANCELLED',
    'EXPIRED',
    'REFUNDED',
  ];

  protected statusDraft = '';
  protected searchDraft = '';
  private readonly page = signal(0);
  private readonly query = signal({ status: '', search: '' });

  protected readonly result = load(() =>
    this.api.orders(
      this.query().status === '' ? null : this.query().status,
      this.query().search === '' ? null : this.query().search,
      this.page(),
    ),
  );

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.nav.orders'), path: '/admin/orders', noindex: true },
      this.language.code(),
    );
  }

  protected apply(): void {
    this.page.set(0);
    this.query.set({ status: this.statusDraft, search: this.searchDraft.trim() });
    this.result.reload();
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
