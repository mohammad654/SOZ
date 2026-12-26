import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent } from '../ui/icon';

/** An address that leads nowhere: say so, and show the way back. */
@Component({
  selector: 'soz-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TPipe, IconComponent],
  template: `
    <section class="soz-section">
      <div class="container">
        <div class="soz-prose mx-auto text-center">
          <span class="soz-eyebrow">404</span>
          <h1>{{ 'notfound.title' | t }}</h1>
          <p class="soz-lead">{{ 'notfound.description' | t }}</p>
          <a routerLink="/en" class="btn-cloth">
            {{ 'notfound.home' | t }}
            <soz-icon name="forward" [size]="15" />
          </a>
        </div>
      </div>
    </section>
  `,
})
export class NotFoundComponent {}
