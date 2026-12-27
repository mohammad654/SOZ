import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { NumberPipe } from '../core/i18n/i18n.pipes';

/**
 * Paging as a row of joined numbers, with real buttons, so a keyboard and a screen reader can
 * use it. A long list never grows a long row: the first page, the last page and the three
 * around the one being read are shown, and what falls away is marked with an ellipsis.
 */
@Component({
  selector: 'soz-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NumberPipe],
  template: `
    @if (totalPages() > 1) {
      <nav class="mt-8 d-flex justify-content-center" [attr.aria-label]="label()">
        <ul class="pagination mb-0">
          @for (item of items(); track $index) {
            <li class="page-item" [class.active]="item === page()" [class.disabled]="item === null">
              @if (item === null) {
                <span class="page-link" aria-hidden="true">…</span>
              } @else {
                <button
                  type="button"
                  class="page-link"
                  [attr.aria-current]="item === page() ? 'page' : null"
                  (click)="goTo.emit(item)"
                >
                  {{ item + 1 | num }}
                </button>
              }
            </li>
          }
        </ul>
      </nav>
    }
  `,
})
export class PagerComponent {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly label = input('');
  readonly goTo = output<number>();

  /** The pages to show, in order, with null where a run of pages is left out. */
  protected readonly items = computed<(number | null)[]>(() => {
    const total = this.totalPages();
    const here = this.page();
    const shown = new Set<number>([0, total - 1]);
    for (let page = here - 1; page <= here + 1; page++) {
      if (page >= 0 && page < total) {
        shown.add(page);
      }
    }
    const pages = [...shown].sort((a, b) => a - b);
    const row: (number | null)[] = [];
    let last = -1;
    for (const page of pages) {
      if (last >= 0 && page > last + 1) {
        row.push(null);
      }
      row.push(page);
      last = page;
    }
    return row;
  });
}
