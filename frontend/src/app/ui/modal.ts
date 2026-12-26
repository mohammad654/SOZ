import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';

import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent } from './icon';

/** Counts the dialogs of one page, so a heading and its dialog always point at each other. */
let dialogs = 0;

/**
 * A dialog of our own: Angular opens and closes it, not Bootstrap's JavaScript (CLAUDE.md §5).
 * Escape closes it, a click beside the sheet closes it, and the keyboard starts inside it.
 * The page decides when it exists: `@if (open()) { <soz-modal …> }`.
 */
@Component({
  selector: 'soz-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, IconComponent],
  host: {
    '(document:keydown.escape)': 'close.emit()',
  },
  template: `
    <div class="soz-modal-backdrop" (click)="backdrop($event)">
      <div
        #sheet
        class="soz-modal"
        [class.soz-modal-wide]="wide()"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="headingId"
        tabindex="-1"
      >
        <div class="soz-modal-head">
          <h2 class="soz-modal-title" [id]="headingId">{{ titleKey() | t }}</h2>
          <button
            type="button"
            class="btn-icon"
            [attr.aria-label]="'action.close' | t"
            (click)="close.emit()"
          >
            <soz-icon name="close" [size]="18" />
          </button>
        </div>

        <div class="soz-modal-body">
          <ng-content />
        </div>

        <div class="soz-modal-foot">
          <ng-content select="[modalFoot]" />
        </div>
      </div>
    </div>
  `,
})
export class ModalComponent {
  private readonly sheet = viewChild.required<ElementRef<HTMLElement>>('sheet');

  readonly titleKey = input.required<string>();
  readonly wide = input(false);

  readonly close = output<void>();

  protected readonly headingId = `soz-modal-${++dialogs}`;

  constructor() {
    afterNextRender(() => {
      const sheet = this.sheet().nativeElement;
      const first = sheet.querySelector<HTMLElement>(
        'input, select, textarea, button, [href], [tabindex]:not([tabindex="-1"])',
      );
      (first ?? sheet).focus();
    });
  }

  /** Only the dark area beside the sheet closes the dialog, never a click inside it. */
  protected backdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close.emit();
    }
  }
}
