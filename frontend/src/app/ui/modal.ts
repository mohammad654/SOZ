import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from './icon';

/**
 * A dialog in Bootstrap's clothes, driven by Angular and not by Bootstrap's JavaScript: the
 * page shows it, the scrim and the cross and Escape close it. The work it holds is given to it,
 * so one shell serves a detail sheet as well as a question that must be answered.
 */
@Component({
  selector: 'soz-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <!-- The scrim is a button, so closing by clicking beside the dialog is also a thing the
         keyboard can reach, and a screen reader hears what it does. -->
    <button
      type="button"
      class="modal-backdrop show border-0 p-0"
      [attr.aria-label]="closeLabel()"
      (click)="closed.emit()"
    ></button>
    <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" [attr.aria-label]="title()">
      <div
        class="modal-dialog modal-dialog-centered modal-dialog-scrollable"
        [class.modal-lg]="wide()"
      >
        <div class="modal-content">
          <div class="modal-header justify-content-start gap-2">
            <h2 class="modal-title fs-base mb-0">{{ title() }}</h2>
            <button
              type="button"
              class="btn-icon btn-icon-danger"
              [attr.aria-label]="closeLabel()"
              [title]="closeLabel()"
              (click)="closed.emit()"
            >
              <soz-icon [name]="'close'" [size]="16" />
            </button>
          </div>
          <div class="modal-body">
            <ng-content />
          </div>
          <div class="modal-footer">
            <ng-content select="[modalFooter]" />
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ModalComponent {
  readonly title = input.required<string>();
  readonly closeLabel = input.required<string>();
  /** A sheet that shows a whole record stands wider than a question that only asks. */
  readonly wide = input(false);
  readonly closed = output<void>();
}
