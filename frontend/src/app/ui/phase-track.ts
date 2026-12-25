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
    <ol class="d-flex flex-wrap align-items-stretch gap-px" [attr.aria-label]="label()">
      @for (step of steps(); track step.key; let index = $index) {
        <li
          class="d-flex min-w-8r flex-equal flex-column gap-1 border-top border-2 px-2 py-2 fs-sm"
          [class.border-cloth]="index <= currentIndex()"
          [class.border-line]="index > currentIndex()"
          [attr.aria-current]="index === currentIndex() ? 'step' : null"
        >
          <span class="fs-xs opacity-70">{{ index + 1 }}/{{ steps().length }}</span>
          <span [class.fw-semibold]="index === currentIndex()">{{ step.label }}</span>
          @if (index < currentIndex()) {
            <span class="fs-xs opacity-80">{{ doneLabel() }}</span>
          } @else if (index === currentIndex()) {
            <span class="fs-xs fw-medium">{{ currentLabel() }}</span>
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
