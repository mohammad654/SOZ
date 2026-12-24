import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** Paging with real buttons, so a keyboard and a screen reader can use it. */
@Component({
  selector: 'soz-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalPages() > 1) {
      <nav class="mt-8 flex items-center justify-between gap-4" [attr.aria-label]="label()">
        <button
          type="button"
          class="min-h-[44px] border border-line px-4 py-2 disabled:opacity-40"
          [disabled]="page() === 0"
          (click)="goTo.emit(page() - 1)"
        >
          {{ previousLabel() }}
        </button>
        <p class="text-sm">{{ positionLabel() }}</p>
        <button
          type="button"
          class="min-h-[44px] border border-line px-4 py-2 disabled:opacity-40"
          [disabled]="isLast()"
          (click)="goTo.emit(page() + 1)"
        >
          {{ nextLabel() }}
        </button>
      </nav>
    }
  `,
})
export class PagerComponent {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly label = input('');
  readonly previousLabel = input('');
  readonly nextLabel = input('');
  readonly positionLabel = input('');
  readonly goTo = output<number>();

  protected readonly isLast = computed(() => this.page() >= this.totalPages() - 1);
}
