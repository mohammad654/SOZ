import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Toast, ToastService } from './toast.service';

/** Where the toasts appear. One of these in the application shell is enough. */
@Component({
  selector: 'soz-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="position-fixed bottom-4 start-4 z-50 d-flex flex-column gap-2 no-print"
      role="status"
      aria-live="polite"
    >
      @for (toast of toasts.toasts(); track toast.id) {
        <div [class]="classes(toast.tone)">
          <span aria-hidden="true">{{ toast.tone === 'problem' ? '!' : '\u2713' }}</span>
          <p class="fs-sm">{{ toast.message }}</p>
          <button
            type="button"
            class="link ms-2 min-h-24 min-w-24 fs-sm"
            [attr.aria-label]="closeLabel()"
            (click)="toasts.dismiss(toast.id)"
          >
            &times;
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .inset-inline-start-4 {
        inset-inline-start: 1rem;
      }
    `,
  ],
})
export class ToastsComponent {
  readonly closeLabel = input('');
  protected readonly toasts = inject(ToastService);

  /** A done message stands in the colour of what went well; the rest keeps the hairline. */
  protected classes(tone: Toast['tone']): string {
    const edge = tone === 'done' ? 'border-ok text-ok' : tone === 'problem' ? 'border-bad' : 'border-line';
    return `enter d-flex align-items-start gap-3 border ${edge} bg-paper px-4 py-3 shadow-lg`;
  }
}
