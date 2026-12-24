import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatDate, formatMoney, formatNumber } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/** What is waiting today: orders to send, low stock, new manuscripts, messages, reviews (R6.3). */
@Component({
  selector: 'soz-admin-dashboard-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'admin.nav.dashboard' | transloco }}</h1>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as board) {
      <ul class="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        @for (item of board.work; track item.key) {
          <li class="bg-paper p-4">
            <a [routerLink]="to(item.link)" class="block">
              <span class="text-sm opacity-70">{{ 'admin.work.' + item.key | transloco }}</span>
              <span class="numeric mt-1 block text-3xl" [class.font-semibold]="item.count > 0">
                {{ count(item.count) }}
              </span>
            </a>
          </li>
        }
      </ul>

      <section class="mt-12">
        <h2>{{ 'admin.dashboard.projects' | transloco }}</h2>
        <ul class="mt-4 flex flex-wrap gap-px bg-line">
          @for (phase of board.projectsPerPhase; track phase.phase) {
            <li class="min-w-[9rem] flex-1 bg-paper p-3">
              <span class="block text-sm opacity-70">{{ 'phase.' + phase.phase | transloco }}</span>
              <span class="numeric mt-1 block text-xl">{{ count(phase.count) }}</span>
            </li>
          }
        </ul>
      </section>

      <section class="mt-12">
        <h2>{{ 'admin.dashboard.lowStock' | transloco }}</h2>
        @if (board.lowStock.length === 0) {
          <p class="mt-3 opacity-80">{{ 'admin.dashboard.stockFine' | transloco }}</p>
        } @else {
          <ul class="mt-4 flex flex-col gap-2">
            @for (book of board.lowStock; track book.bookId) {
              <li class="flex items-center justify-between gap-4 border-b border-line pb-2">
                <a [routerLink]="to('/admin/books/' + book.bookId)" class="underline">
                  {{ book.title }}
                </a>
                <span class="numeric">{{ count(book.stock) }}</span>
              </li>
            }
          </ul>
        }
      </section>

      <section class="mt-12">
        <h2>{{ 'admin.dashboard.latestOrders' | transloco }}</h2>
        <table class="soz-table mt-4 w-full">
          <caption class="sr-only">{{ 'admin.dashboard.latestOrders' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'admin.order.number' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.order.date' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.order.status' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'cart.total' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (order of board.latestOrders; track order.id) {
              <tr>
                <td>
                  <a [routerLink]="to('/admin/orders/' + order.id)" class="underline" dir="ltr">
                    {{ order.number }}
                  </a>
                </td>
                <td>{{ date(order.createdAt) }}</td>
                <td>{{ 'orderStatus.' + order.status | transloco }}</td>
                <td class="numeric text-end">{{ money(order.total) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    }
  `,
})
export class AdminDashboardPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.dashboard());

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('admin.menu'), path: '/admin', noindex: true },
      this.language.code(),
    );
  }

  /** The server sends a path such as /admin/orders; the language goes in front of it. */
  protected to(link: string): unknown[] {
    return ['/', this.language.code(), ...link.split('/').filter((part) => part !== '')];
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected date(value: string): string {
    return formatDate(value, this.language.locale());
  }
}
