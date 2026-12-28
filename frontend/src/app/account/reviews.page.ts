import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { AccountApiService } from '../core/api/account-api.service';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { ToastService } from '../ui/toast.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';
import { NumberPipe } from '../core/i18n/i18n.pipes';
import { IconComponent } from '../ui/icon';

/**
 * My reviews (R8.2). A review waits for the office to read it before it appears on the book page,
 * and that is said here in so many words.
 */
@Component({
  selector: 'soz-account-reviews-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule,
    RouterLink,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent, NumberPipe, IconComponent],
  template: `
    <h1>{{ 'account.nav.reviews' | transloco }}</h1>
    <p class="mt-3 measure opacity-85">{{ 'account.reviews.intro' | transloco }}</p>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as reviews) {
      @if (reviews.length === 0) {
        <soz-empty-state
          class="mt-8 d-block"
          [title]="'account.reviews.empty.title' | transloco"
          [description]="'account.reviews.empty.description' | transloco"
        />
      } @else {
        <ul class="mt-8 d-flex flex-column">
          @for (review of reviews; track review.id) {
            <li class="border-bottom border-line py-5">
              <div class="d-flex flex-wrap align-items-baseline justify-content-between gap-4">
                <a
                  [routerLink]="['/', language.code(), 'books', review.bookSlug]"
                  class="title-link fs-lg"
                  dir="auto"
                >{{ review.bookTitle }}</a>
                <p class="fs-sm">
                  {{ 'book.reviewStars' | transloco: { rating: review.rating | num } }} ·
                  {{ 'reviewStatus.' + review.status | transloco }}
                </p>
              </div>
              @if (review.title) {
                <p class="mt-2 fw-medium" dir="auto">{{ review.title }}</p>
              }
              @if (review.body) {
                <p class="mt-1 measure" dir="auto">{{ review.body }}</p>
              }
              <div class="mt-2 d-flex flex-wrap align-items-center gap-4 fs-sm">
                <span class="opacity-70">{{ date(review.createdAt) }}</span>
                <button type="button" class="btn btn-quiet" (click)="remove(review.id)">
                  <soz-icon name="delete" [size]="16" />
                  {{ 'action.delete' | transloco }}
                </button>
              </div>
            </li>
          }
        </ul>
      }
    }

    <p class="mt-10 measure fs-sm opacity-70">{{ 'account.reviews.howTo' | transloco }}</p>
  `,
})
export class AccountReviewsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AccountApiService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  protected readonly busy = signal(false);
  protected readonly result = load(() => this.api.reviews());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('account.nav.reviews'),
        path: '/account/reviews',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected remove(id: string): void {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.api.removeReview(id).subscribe({
      next: () => {
        this.busy.set(false);
        this.result.reload();
        this.toasts.show(this.transloco.translate('account.reviews.removed'));
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        this.toasts.show(this.transloco.translate(ApiError.from(cause).messageKey), 'problem');
      },
    });
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }
}
