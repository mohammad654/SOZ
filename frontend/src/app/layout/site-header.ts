import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { TPipe } from '../core/i18n/t-pipe';
import { IconComponent } from '../ui/icon';
import { LogoComponent } from '../ui/logo';

/**
 * The cloth band on top of every public page: the mark, the way through the site, and the two
 * things a reader always wants at hand. On a phone the menu opens from a button; it is Angular's
 * own, no Bootstrap JavaScript.
 *
 * Step 2 of INSTRUCTIONS.md gives this band its final content.
 */
@Component({
  selector: 'soz-site-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, TPipe, IconComponent, LogoComponent],
  template: `
    <header class="soz-header">
      <div class="container">
        <div class="soz-header-bar">
          <a routerLink="/en" class="soz-grow d-inline-flex" [attr.aria-label]="'nav.home' | t">
            <soz-logo [height]="40" />
          </a>

          <nav class="soz-nav d-none d-lg-flex" [attr.aria-label]="'nav.main' | t">
            @for (item of items; track item.path) {
              <a
                class="soz-nav-link"
                [routerLink]="item.path"
                routerLinkActive="is-current"
                [routerLinkActiveOptions]="{ exact: item.path === '/en' }"
              >
                {{ item.key | t }}
              </a>
            }
          </nav>

          <div class="d-flex align-items-center gap-1">
            <a
              routerLink="/en/cart"
              class="btn-icon"
              [attr.aria-label]="'nav.cart' | t"
            >
              <soz-icon name="cart" [size]="19" />
            </a>
            <a
              routerLink="/en/account"
              class="btn-icon"
              [attr.aria-label]="'nav.account' | t"
            >
              <soz-icon name="person" [size]="19" />
            </a>
            <button
              type="button"
              class="btn-icon d-lg-none"
              [attr.aria-label]="(open() ? 'nav.close' : 'nav.menu') | t"
              [attr.aria-expanded]="open()"
              aria-controls="soz-menu"
              (click)="open.set(!open())"
            >
              <soz-icon [name]="open() ? 'close' : 'menu'" [size]="20" />
            </button>
          </div>
        </div>

        @if (open()) {
          <nav id="soz-menu" class="d-lg-none pb-3" [attr.aria-label]="'nav.main' | t">
            <ul class="soz-footer-list">
              @for (item of items; track item.path) {
                <li>
                  <a
                    class="soz-nav-link d-inline-block py-1"
                    [routerLink]="item.path"
                    routerLinkActive="is-current"
                    [routerLinkActiveOptions]="{ exact: item.path === '/en' }"
                    (click)="open.set(false)"
                  >
                    {{ item.key | t }}
                  </a>
                </li>
              }
            </ul>
          </nav>
        }
      </div>
    </header>
  `,
})
export class SiteHeaderComponent {
  protected readonly open = signal(false);

  protected readonly items = [
    { path: '/en', key: 'nav.home' },
    { path: '/en/books', key: 'nav.books' },
    { path: '/en/authors', key: 'nav.authors' },
    { path: '/en/news', key: 'nav.news' },
    { path: '/en/about', key: 'nav.about' },
    { path: '/en/publish', key: 'nav.publish' },
    { path: '/en/contact', key: 'nav.contact' },
  ];
}
