import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from '../core/i18n/t-pipe';
import { LogoComponent } from '../ui/logo';

/**
 * The band below every public page: what this house is, the way to the rest of the site and the
 * lines the law asks for. Step 2 of INSTRUCTIONS.md fills in the newsletter and the legal pages.
 */
@Component({
  selector: 'soz-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TPipe, LogoComponent],
  template: `
    <footer class="soz-footer">
      <div class="container">
        <div class="row g-4">
          <div class="col-12 col-lg-5">
            <soz-logo [height]="44" />
            <p class="mt-3 mb-0" style="max-width: 46ch">{{ 'footer.about' | t }}</p>
          </div>

          <div class="col-6 col-lg-3">
            <p class="soz-footer-title">{{ 'footer.links' | t }}</p>
            <ul class="soz-footer-list">
              @for (item of links; track item.path) {
                <li><a class="soz-nav-link" [routerLink]="item.path">{{ item.key | t }}</a></li>
              }
            </ul>
          </div>

          <div class="col-6 col-lg-4">
            <p class="soz-footer-title">{{ 'footer.service' | t }}</p>
            <ul class="soz-footer-list">
              <li><a class="soz-nav-link" routerLink="/en/contact">{{ 'footer.contact' | t }}</a></li>
              <li>
                <a class="soz-nav-link" routerLink="/en/withdrawal">{{ 'footer.withdrawal' | t }}</a>
              </li>
            </ul>
          </div>
        </div>

        <div class="soz-footer-rule d-flex flex-wrap justify-content-between gap-2">
          <span>{{ 'footer.rights' | t }}</span>
          <span>{{ 'footer.company' | t }}</span>
        </div>
      </div>
    </footer>
  `,
})
export class SiteFooterComponent {
  protected readonly links = [
    { path: '/en/books', key: 'nav.books' },
    { path: '/en/authors', key: 'nav.authors' },
    { path: '/en/news', key: 'nav.news' },
    { path: '/en/about', key: 'nav.about' },
    { path: '/en/publish', key: 'nav.publish' },
  ];
}
