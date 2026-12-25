import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FavouritesService } from '../core/favourites.service';
import { SessionService } from '../core/session.service';
import { FooterComponent } from '../ui/footer';
import { HeaderComponent } from '../ui/header';
import { ToTopComponent } from '../ui/to-top';

/**
 * The frame of every public page: header, the page itself, footer. Who is signed in is asked once
 * in the browser, never while the page is rendered on the server: a public page is the same for
 * everyone and may be cached.
 */
@Component({
  selector: 'soz-public-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, ToTopComponent],
  template: `
    <soz-header />
    <main id="main" tabindex="-1">
      <router-outlet />
    </main>
    <soz-footer />
    <soz-to-top />
  `,
})
export class PublicLayoutComponent {
  private readonly session = inject(SessionService);
  private readonly favourites = inject(FavouritesService);

  constructor() {
    afterNextRender(async () => {
      await this.session.ensureLoaded();
      // Which books this reader keeps: read once, so every heart on the page knows its state.
      this.favourites.load();
    });
  }
}
