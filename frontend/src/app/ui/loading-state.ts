import { ChangeDetectionStrategy, Component } from '@angular/core';

import { TPipe } from '../core/i18n/t-pipe';

/** A list that is still being fetched says so, out loud for a screen reader as well. */
@Component({
  selector: 'soz-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe],
  template: `
    <div class="soz-state" role="status" aria-live="polite">
      <span class="soz-spinner" aria-hidden="true"></span>
      <p class="soz-state-text">{{ 'state.loading' | t }}</p>
    </div>
  `,
})
export class LoadingComponent {}
