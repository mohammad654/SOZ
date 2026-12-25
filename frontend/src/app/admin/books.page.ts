import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AdminApiService } from '../core/api/admin-api.service';
import { formatMoney, formatNumber } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { PagerComponent } from '../ui/pager';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** Every book, with its status, price and stock. One click opens the editor (R10.2). */
@Component({
  selector: 'soz-admin-books-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule,
    RouterLink,
    TranslocoPipe,
    PagerComponent,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-4">
      <h1>{{ 'admin.nav.books' | transloco }}</h1>
      <a
        [routerLink]="['/', language.code(), 'admin', 'books', 'new']"
        class="min-h-44 bg-cloth px-4 py-2 text-gold"
      >{{ 'admin.book.add' | transloco }}</a>
    </div>

    <form class="mt-6 d-flex flex-wrap align-items-end gap-4" (ngSubmit)="apply()">
      <label class="d-flex flex-column gap-1.5">
        <span class="fs-sm fw-medium">{{ 'admin.filter.search' | transloco }}</span>
        <input name="search" [(ngModel)]="search" class="min-h-44 border border-line px-3 py-2" />
      </label>
      <label class="d-flex flex-column gap-1.5">
        <span class="fs-sm fw-medium">{{ 'admin.filter.status' | transloco }}</span>
        <select name="status" [(ngModel)]="status" class="min-h-44 border border-line px-3 py-2">
          <option value="">{{ 'admin.filter.all' | transloco }}</option>
          @for (option of statuses; track option) {
            <option [value]="option">{{ 'bookStatus.' + option | transloco }}</option>
          }
        </select>
      </label>
      <button type="submit" class="min-h-44 border border-cloth px-4 py-2">
        {{ 'action.search' | transloco }}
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
    } @else if (result.data(); as page) {
      @if (page.items.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'admin.book.empty.title' | transloco"
          [description]="'admin.book.empty.description' | transloco"
        />
      } @else {
        <table class="soz-table mt-8 w-100">
          <caption class="visually-hidden">{{ 'admin.nav.books' | transloco }}</caption>
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ 'admin.book.title' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.book.authors' | transloco }}</th>
              <th scope="col" class="text-start">{{ 'admin.filter.status' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.book.price' | transloco }}</th>
              <th scope="col" class="text-end">{{ 'admin.book.stock' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (book of page.items; track book.id) {
              <tr>
                <td>
                  <a
                    [routerLink]="['/', language.code(), 'admin', 'books', book.id]"
                    class="link"
                  >{{ book.title }}</a>
                  <span class="d-block fs-sm opacity-70" dir="ltr">{{ book.slug }}</span>
                </td>
                <td>{{ book.authors }}</td>
                <td>{{ 'bookStatus.' + book.status | transloco }}</td>
                <td class="numeric text-end">
                  {{ money(book.salePrice ?? book.price) }}
                  @if (book.salePrice) {
                    <span class="d-block fs-sm opacity-70">{{ money(book.price) }}</span>
                  }
                </td>
                <td class="numeric text-end" [class.fw-semibold]="book.stock < 5">
                  {{ count(book.stock) }}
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
export class AdminBooksPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AdminApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly statuses = ['DRAFT', 'PUBLISHED', 'COMING_SOON'];
  protected search = '';
  protected status = '';

  private readonly page = signal(0);
  private readonly query = signal({ search: '', status: '' });

  protected readonly result = load(() =>
    this.api.books(
      this.query().status === '' ? null : this.query().status,
      this.query().search === '' ? null : this.query().search,
      this.page(),
      null,
    ),
  );

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('admin.nav.books'),
        path: '/admin/books',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected apply(): void {
    this.page.set(0);
    this.query.set({ search: this.search.trim(), status: this.status });
    this.result.reload();
  }

  protected goTo(page: number): void {
    this.page.set(page);
    this.result.reload();
  }

  protected money(amount: number): string {
    return formatMoney(amount, this.language.locale());
  }

  protected count(value: number): string {
    return formatNumber(value, this.language.locale());
  }
}
