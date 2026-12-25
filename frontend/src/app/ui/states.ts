import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from './icon';

/**
 * Every list has a loading, an empty and an error state (§7). An empty state says what to do
 * next, and an error says what went wrong and how to try again.
 */
@Component({
  selector: 'soz-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rule flex flex-col items-start gap-3 py-12">
      <p class="font-[family-name:var(--font-display)] text-xl">{{ title() }}</p>
      @if (description()) {
        <p class="opacity-80">{{ description() }}</p>
      }
      <ng-content />
    </div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
}

@Component({
  selector: 'soz-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center gap-3 py-12" role="status" aria-live="polite">
      <span class="dot" aria-hidden="true"></span>
      <span>{{ label() }}</span>
    </div>
  `,
  styles: [
    `
      .dot {
        inline-size: 0.75rem;
        block-size: 0.75rem;
        border-radius: 50%;
        background: var(--cloth-text);
        animation: soz-pulse 1.2s ease-in-out infinite;
      }

      @keyframes soz-pulse {
        0%,
        100% {
          opacity: 0.3;
        }
        50% {
          opacity: 1;
        }
      }
    `,
  ],
})
export class LoadingComponent {
  readonly label = input('');
}

@Component({
  selector: 'soz-error-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="rule flex flex-col items-start gap-3 py-12" role="alert">
      <p class="flex items-center gap-2 font-[family-name:var(--font-display)] text-xl">
        <soz-icon name="alert" [size]="24" />
        {{ title() }}
      </p>
      <p class="opacity-80">{{ description() }}</p>
      @if (retryLabel()) {
        <button type="button" class="btn btn-outline btn-sm border-cloth" (click)="retry.emit()">
          <soz-icon name="return" [size]="16" />
          {{ retryLabel() }}
        </button>
      }
    </div>
  `,
})
export class ErrorStateComponent {
  readonly title = input.required<string>();
  readonly description = input('');
  readonly retryLabel = input('');
  readonly retry = output<void>();
}
