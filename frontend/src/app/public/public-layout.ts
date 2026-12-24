import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FooterComponent } from '../ui/footer';
import { HeaderComponent } from '../ui/header';

/** The frame of every public page: header, the page itself, footer. */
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
export class PublicLayoutComponent {}
