import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent, IconName } from './icon';

/** How something stands. Colour alone never says it: there is always a sign and a word. */
export type StatusKind = 'ok' | 'wait' | 'bad' | 'info' | 'quiet';

const SIGNS: Record<StatusKind, IconName> = {
  ok: 'ok',
  wait: 'wait',
  bad: 'warning',
  info: 'info',
  quiet: 'info',
};

@Component({
  selector: 'soz-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe, IconComponent],
  template: `
    <span [class]="'soz-status soz-status-' + kind()">
      <soz-icon [name]="sign()" [size]="13" />
      {{ labelKey() | t }}
    </span>
  `,
})
export class StatusComponent {
  readonly kind = input.required<StatusKind>();
  readonly labelKey = input.required<string>();

  protected readonly sign = computed<IconName>(() => SIGNS[this.kind()]);
}
