import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { TPipe } from '../core/i18n/t-pipe';

/**
 * The frame of every list on the site: a head with its title and the buttons that belong to the
 * whole list, a row of filters, the table itself, and the pages below it. The table scrolls
 * sideways on a narrow screen, so the page never does.
 */
@Component({
  selector: 'soz-table-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TPipe],
  template: `
    <section class="soz-panel">
      @if (titleKey() !== null) {
        <div class="soz-panel-head">
          <div>
            <h2 class="soz-panel-title">{{ titleKey()! | t }}</h2>
            @if (noteKey() !== null) {
              <p class="soz-panel-note">{{ noteKey()! | t }}</p>
            }
          </div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <ng-content select="[panelActions]" />
          </div>
        </div>
      }

      <ng-content select="[panelTools]" />

      <div class="soz-table-scroll">
        <ng-content />
      </div>

      <ng-content select="[panelFoot]" />
    </section>
  `,
})
export class TablePanelComponent {
  readonly titleKey = input<string | null>(null);
  readonly noteKey = input<string | null>(null);
}
