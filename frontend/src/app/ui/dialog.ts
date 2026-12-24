import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * A dialog on the native <dialog> element: the browser handles the focus trap, Escape and the
 * backdrop, so there is nothing to get wrong by hand.
 */
@Component({
  selector: 'soz-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="w-[min(32rem,92vw)] bg-paper p-0 text-ink" (close)="closed.emit()">
      <form method="dialog" class="flex flex-col gap-4 p-6">
        <h2 class="text-xl">{{ title() }}</h2>
        <div class="text-base">
          <ng-content />
        </div>
        <div class="flex flex-wrap justify-end gap-3">
          <button type="submit" value="cancel" class="min-h-[44px] border border-line px-4 py-2">
            {{ cancelLabel() }}
          </button>
          <button
            type="button"
            class="min-h-[44px] bg-cloth px-4 py-2 text-gold"
            (click)="confirm()"
          >
            {{ confirmLabel() }}
          </button>
        </div>
      </form>
    </dialog>
  `,
  styles: [
    `
      dialog::backdrop {
        background: color-mix(in srgb, var(--ink) 55%, transparent);
      }
    `,
  ],
})
export class DialogComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly confirmLabel = input('');
  readonly cancelLabel = input('');
  readonly confirmed = output<void>();
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (!this.host.nativeElement.ownerDocument?.defaultView) {
        return;
      }
      if (this.open() && !element.open) {
        element.showModal();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }

  protected confirm(): void {
    this.confirmed.emit();
    this.dialog().nativeElement.close();
  }
}
