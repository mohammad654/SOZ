import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ToastService } from './toast.service';

/** Where the toasts appear. One of these in the application shell is enough. */
@Component({
  selector: 'soz-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="fixed bottom-4 inset-inline-start-4 z-50 flex flex-col gap-2 no-print"
      role="status"
      aria-live="polite"
    >
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="enter flex items-start gap-3 border border-line bg-paper px-4 py-3 shadow-lg">
          <span aria-hidden="true">{{ toast.tone === 'problem' ? '!' : '\u2713' }}</span>
          <p class="text-sm">{{ toast.message }}</p>
          <button
            type="button"
            class="ms-2 min-h-[24px] min-w-[24px] text-sm underline"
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
}
