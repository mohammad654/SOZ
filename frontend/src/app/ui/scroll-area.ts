import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * A strip that scrolls sideways on its own, so a wide table never drags the
 * whole page with it. It is a named region and takes focus, so someone working
 * from the keyboard can scroll it too.
 */
@Component({
  selector: 'soz-scroll-area',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  host: { class: 'd-block min-w-0' },
  template: `
    <div
      class="scroll-strip position-relative min-w-0 overflow-x-auto"
      role="region"
      tabindex="0"
      [attr.aria-label]="label() | transloco"
    >
      <ng-content />
    </div>
  `,
})
export class ScrollAreaComponent {
  /** Translation key for the name of the region. */
  readonly label = input('nav.content');
}
