import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent, IconName } from './icon';

/** Nothing to show, and what could be done about it. Every list has one of these. */
@Component({
  selector: 'soz-empty',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, IconComponent],
  template: `
    <div class="soz-state">
      <span class="soz-state-mark">
        <soz-icon [name]="icon()" [size]="20" />
      </span>
      <p class="soz-state-title">{{ titleKey() | t }}</p>
      @if (textKey() !== null) {
        <p class="soz-state-text">{{ textKey()! | t }}</p>
      }
      <!-- The way out, if the screen has one. -->
      <ng-content />
    </div>
  `,
})
export class EmptyComponent {
  readonly titleKey = input.required<string>();
  readonly textKey = input<string | null>(null);
  readonly icon = input<IconName>('empty');
}
