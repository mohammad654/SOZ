import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { TPipe } from '../core/i18n/t-pipe';
import { SiteFooterComponent } from './site-footer';
import { SiteHeaderComponent } from './site-header';

/** The frame every public page sits in: band, content, band, and a way past the menu. */
@Component({
  selector: 'soz-public-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, TPipe, SiteHeaderComponent, SiteFooterComponent],
  template: `
    <a class="soz-skip" href="#soz-content">{{ 'nav.skip' | t }}</a>
    <soz-site-header />
    <main id="soz-content" class="soz-main">
      <router-outlet />
    </main>
    <soz-site-footer />
  `,
})
export class PublicFrameComponent {}
