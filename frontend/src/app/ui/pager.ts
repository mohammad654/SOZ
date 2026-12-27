import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** Paging with real buttons, so a keyboard and a screen reader can use it. */
@Component({
  selector: 'soz-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalPages() > 1) {
      <nav class="mt-8 d-flex align-items-center justify-content-between gap-4" [attr.aria-label]="label()">
        <button
          type="button"
          [class]="page() === 0 ? 'btn btn-outline-secondary btn-sm' : 'btn btn-secondary btn-sm'"
          [disabled]="page() === 0"
          (click)="goTo.emit(page() - 1)"
        >
          {{ previousLabel() }}
        </button>
        <p class="fs-sm">{{ positionLabel() }}</p>
        <button
          type="button"
          [class]="isLast() ? 'btn btn-outline-secondary btn-sm' : 'btn btn-secondary btn-sm'"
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
