import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from '../../core/i18n/t-pipe';
import { IconComponent } from '../../ui/icon';

/**
 * The front door. This is the foundation's version: the band, the words and the two steps a
 * visitor can take. Step 2 of INSTRUCTIONS.md builds the real home page on the data of
 * `/public/home`.
 */
@Component({
  selector: 'soz-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TPipe, IconComponent],
  template: `
    <section class="soz-section soz-band-warm">
      <div class="container">
        <div class="soz-prose">
          <span class="soz-eyebrow">{{ 'home.hero.quoteBy' | t }}</span>
          <h1>{{ 'home.hero.slogan' | t }}</h1>
          <p class="soz-lead">{{ 'home.hero.intro' | t }}</p>
          <div class="d-flex flex-wrap gap-2 mt-4">
            <a routerLink="/en/books" class="btn-cloth">
              {{ 'home.hero.discover' | t }}
              <soz-icon name="forward" [size]="15" />
            </a>
            <a routerLink="/en/publish" class="btn-outline-cloth">{{ 'home.hero.publish' | t }}</a>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class HomePageComponent {}
