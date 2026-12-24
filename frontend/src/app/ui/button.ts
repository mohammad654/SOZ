import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

export type ButtonTone = 'cloth' | 'outline' | 'quiet' | 'danger';

/**
 * One button, three tones. Gold-beige is never used for text on white (D-05), so the quiet and
 * outline tones use ink, and only the cloth tone carries gold lettering.
 */
@Component({
  selector: 'soz-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @if (link()) {
      <a [routerLink]="link()" [queryParams]="queryParams()" [class]="classes()">
        <ng-content />
      </a>
    } @else {
      <button
        [type]="type()"
        [disabled]="disabled() || busy()"
        [class]="classes()"
        (click)="pressed.emit()"
      >
        @if (busy()) {
          <span class="soz-spinner" aria-hidden="true"></span>
        }
        <ng-content />
      </button>
    }
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .soz-spinner {
        inline-size: 0.9em;
        block-size: 0.9em;
        border: 2px solid currentColor;
        border-top-color: transparent;
        border-radius: 50%;
        animation: soz-spin 700ms linear infinite;
      }

      @keyframes soz-spin {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
})
export class ButtonComponent {
  readonly tone = input<ButtonTone>('cloth');
  readonly type = input<'button' | 'submit'>('button');
  readonly disabled = input(false);
  readonly busy = input(false);
  readonly block = input(false);
  readonly small = input(false);
  readonly link = input<string | unknown[] | null>(null);
  readonly queryParams = input<Record<string, unknown> | null>(null);
  readonly pressed = output<void>();

  protected readonly classes = computed(() => {
    const base =
      'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-200 ' +
      'disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] text-center';
    const size = this.small() ? 'px-3 py-1.5 text-sm min-h-[36px]' : 'px-5 py-2.5';
    const width = this.block() ? 'w-full' : '';
    const tones: Record<ButtonTone, string> = {
      cloth: 'bg-cloth text-gold hover:bg-cloth-deep',
      outline: 'border border-cloth text-ink hover:bg-paper-warm',
      quiet: 'text-ink underline underline-offset-4 hover:bg-paper-warm min-h-[36px] px-2',
      danger: 'border border-ink text-ink hover:bg-ink hover:text-paper',
    };
    return [base, size, width, tones[this.tone()]].filter(Boolean).join(' ');
  });
}
