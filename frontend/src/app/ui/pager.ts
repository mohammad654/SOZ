import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent } from './icon';

/**
 * The pages of a list, the way the API counts them: the first page is 0, and the list says how
 * many results there are in total.
 */
@Component({
  selector: 'soz-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, IconComponent],
  template: `
    <nav class="soz-pager" [attr.aria-label]="'state.pager' | t">
      <span class="soz-pager-count">{{ 'state.results' | t: { count: total() } }}</span>

      <div class="soz-pager-steps">
        <button
          type="button"
          class="btn-icon"
          [attr.aria-label]="'action.previous' | t"
          [disabled]="first()"
          (click)="go(page() - 1)"
        >
          <soz-icon name="previous" />
        </button>

        <span class="soz-pager-position">
          {{ 'state.pagePosition' | t: { page: page() + 1, total: pageCount() } }}
        </span>

        <button
          type="button"
          class="btn-icon"
          [attr.aria-label]="'action.next' | t"
          [disabled]="last()"
          (click)="go(page() + 1)"
        >
          <soz-icon name="next" />
        </button>
      </div>
    </nav>
  `,
})
export class PagerComponent {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly total = input.required<number>();

  readonly pageChange = output<number>();

  protected readonly pageCount = computed(() => Math.max(1, this.totalPages()));
  protected readonly first = computed(() => this.page() <= 0);
  protected readonly last = computed(() => this.page() >= this.pageCount() - 1);

  protected go(page: number): void {
    if (page >= 0 && page < this.pageCount() && page !== this.page()) {
      this.pageChange.emit(page);
    }
  }
}
