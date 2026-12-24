import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartService } from '../core/cart.service';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { LanguageSwitchComponent } from './language-switch';
import { LogoComponent } from './logo';

interface MenuItem {
  readonly key: string;
  readonly path: readonly string[];
}

/**
 * The header with the eight menu items of R4.0, the basket, the account and the language
 * switch. On a small screen the menu folds into one button; nothing is hidden from a keyboard.
 */
@Component({
  selector: 'soz-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, TranslocoPipe, LogoComponent, LanguageSwitchComponent],
  template: `
    <header class="on-cloth no-print">
      <div class="shell flex items-center justify-between gap-4 py-3">
        <a [routerLink]="['/', language.code()]" class="flex items-center" [attr.aria-label]="'nav.home' | transloco">
          <soz-logo [height]="44" />
        </a>

        <nav class="hidden lg:block" [attr.aria-label]="'nav.main' | transloco">
          <ul class="flex flex-wrap items-center gap-x-5 gap-y-1">
            @for (item of menu; track item.key) {
              <li>
                <a
                  [routerLink]="link(item)"
                  routerLinkActive="underline font-semibold"
                  [routerLinkActiveOptions]="{ exact: item.path.length === 0 }"
                  class="inline-flex min-h-[40px] items-center text-sm"
                >{{ item.key | transloco }}</a>
              </li>
            }
          </ul>
        </nav>

        <div class="flex items-center gap-3">
          <soz-language-switch class="hidden md:block" [label]="'nav.language' | transloco" />

          <a
            [routerLink]="link({ key: '', path: ['cart'] })"
            class="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-sm"
          >
            <span>{{ 'nav.cart' | transloco }}</span>
            @if (cart.count() > 0) {
              <span class="numeric border border-current px-1.5 text-xs">{{ cart.count() }}</span>
            }
          </a>

          <a
            [routerLink]="accountLink()"
            class="inline-flex min-h-[44px] items-center px-2 text-sm"
          >{{ (session.signedIn() ? 'nav.account' : 'nav.signin') | transloco }}</a>

          <button
            type="button"
            class="inline-flex min-h-[44px] items-center px-2 text-sm lg:hidden"
            [attr.aria-expanded]="open()"
            aria-controls="soz-mobile-menu"
            (click)="open.set(!open())"
          >
            {{ (open() ? 'nav.close' : 'nav.menu') | transloco }}
          </button>
        </div>
      </div>

      @if (open()) {
        <div id="soz-mobile-menu" class="shell border-t border-current/20 pb-4 lg:hidden">
          <nav [attr.aria-label]="'nav.main' | transloco">
            <ul class="flex flex-col">
              @for (item of menu; track item.key) {
                <li>
                  <a
                    [routerLink]="link(item)"
                    class="block py-3 text-base border-b border-current/15"
                    (click)="open.set(false)"
                  >{{ item.key | transloco }}</a>
                </li>
              }
            </ul>
          </nav>
          <soz-language-switch class="mt-4 block md:hidden" [label]="'nav.language' | transloco" />
        </div>
      }
    </header>
  `,
})
export class HeaderComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  protected readonly cart = inject(CartService);

  protected readonly open = signal(false);

  protected readonly menu: readonly MenuItem[] = [
    { key: 'nav.home', path: [] },
    { key: 'nav.books', path: ['books'] },
    { key: 'nav.authors', path: ['authors'] },
    { key: 'nav.publish', path: ['publish'] },
    { key: 'nav.about', path: ['about'] },
    { key: 'nav.news', path: ['news'] },
    { key: 'nav.contact', path: ['contact'] },
    { key: 'nav.store', path: ['store'] },
  ];

  protected readonly accountLink = computed(() => {
    const code = this.language.code();
    if (!this.session.signedIn()) {
      return ['/', code, 'account', 'login'];
    }
    switch (this.session.role()) {
      case 'WRITER':
        return ['/', code, 'writer'];
      case 'STAFF':
      case 'OWNER':
        return ['/', code, 'admin'];
      default:
        return ['/', code, 'account'];
    }
  });

  protected link(item: MenuItem): unknown[] {
    return ['/', this.language.code(), ...item.path];
  }
}
