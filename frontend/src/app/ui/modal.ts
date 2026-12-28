import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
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
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <!-- The scrim is a button, so closing by clicking beside the dialog is also a thing the
         keyboard can reach, and a screen reader hears what it does. -->
    <button
      type="button"
      class="modal-backdrop show border-0 p-0"
      [attr.aria-label]="closeLabel()"
      (click)="closed.emit()"
    ></button>
    <div
      #dialog
      class="modal d-block"
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="title()"
    >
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

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly document = inject(DOCUMENT);
  /** Whoever opened it gets the focus back when it goes (WCAG 2.4.3). */
  private readonly opener = this.document.activeElement;

  constructor() {
    afterNextRender(() => this.firstInside()?.focus());
    inject(DestroyRef).onDestroy(() => {
      if (this.opener instanceof HTMLElement && this.opener.isConnected) {
        this.opener.focus();
      }
    });
  }

  /**
   * While it is open, it is the only thing there is: Escape closes it and the tab key walks a
   * ring inside it instead of wandering off into the page behind the scrim (WCAG 2.1.2).
   */
  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.closed.emit();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const inside = this.focusable();
    if (inside.length === 0) {
      return;
    }
    const edge = event.shiftKey ? inside[0] : inside[inside.length - 1];
    const active = this.document.activeElement;
    if (active === edge || !this.dialog().nativeElement.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? inside[inside.length - 1] : inside[0]).focus();
    }
  }

  private firstInside(): HTMLElement | undefined {
    return this.focusable()[0] ?? this.dialog().nativeElement;
  }

  private focusable(): HTMLElement[] {
    const selector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),' +
      ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return [...this.dialog().nativeElement.querySelectorAll<HTMLElement>(selector)].filter(
      (element) => element.offsetParent !== null || element === this.document.activeElement,
    );
  }
}
