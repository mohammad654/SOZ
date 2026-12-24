import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A section heading with an optional line of explanation and a link on the far side. The rule
 * under it is the hairline of §7; there is no eyebrow label above it.
 */
@Component({
  selector: 'soz-section-heading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4 rule pt-4 mb-6">
      <div>
        @if (level() === 1) {
          <h1>{{ title() }}</h1>
        } @else {
          <h2>{{ title() }}</h2>
        }
        @if (description()) {
          <p class="mt-2 opacity-80">{{ description() }}</p>
        }
      </div>
      <ng-content />
    </div>
  `,
})
export class SectionHeadingComponent {
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
  readonly level = input<1 | 2>(2);
}
