import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface PhaseStep {
  readonly key: string;
  readonly label: string;
}

/**
 * The six phases of a book project (§10), as a track the writer can read at a glance. The
 * current phase is marked in words as well as in weight, and the track reads from the start of
 * the line, so it turns around by itself in a right-to-left page.
 */
@Component({
  selector: 'soz-phase-track',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="flex flex-wrap items-stretch gap-px" [attr.aria-label]="label()">
      @for (step of steps(); track step.key; let index = $index) {
        <li
          class="flex min-w-[8rem] flex-1 flex-col gap-1 border-t-2 px-2 py-2 text-sm"
          [class.border-cloth]="index <= currentIndex()"
          [class.border-line]="index > currentIndex()"
          [attr.aria-current]="index === currentIndex() ? 'step' : null"
        >
          <span class="text-xs opacity-70">{{ index + 1 }}/{{ steps().length }}</span>
          <span [class.font-semibold]="index === currentIndex()">{{ step.label }}</span>
          @if (index < currentIndex()) {
            <span class="text-xs opacity-80">{{ doneLabel() }}</span>
          } @else if (index === currentIndex()) {
            <span class="text-xs font-medium">{{ currentLabel() }}</span>
          }
        </li>
      }
    </ol>
  `,
})
export class PhaseTrackComponent {
  readonly steps = input.required<readonly PhaseStep[]>();
  readonly currentIndex = input.required<number>();
  readonly label = input('');
  readonly doneLabel = input('');
  readonly currentLabel = input('');
}
