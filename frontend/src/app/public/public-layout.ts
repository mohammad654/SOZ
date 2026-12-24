import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionService } from '../core/session.service';
import { FooterComponent } from '../ui/footer';
import { HeaderComponent } from '../ui/header';

/**
 * The frame of every public page: header, the page itself, footer. Who is signed in is asked once
 * in the browser, never while the page is rendered on the server: a public page is the same for
 * everyone and may be cached.
 */
@Component({
  selector: 'soz-public-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, HeaderComponent, FooterComponent],
  template: `
    <soz-header />
    <main id="main" tabindex="-1">
      <router-outlet />
    </main>
    <soz-footer />
  `,
})
export class PublicLayoutComponent {
  private readonly session = inject(SessionService);

  constructor() {
    afterNextRender(() => {
      void this.session.ensureLoaded();
    });
  }
}
