import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PublicApiService } from '../core/api/public-api.service';
import { GenreRef } from '../core/api/public.models';
import { CartService } from '../core/cart.service';
import { FavouritesService } from '../core/favourites.service';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { IconComponent, IconName } from './icon';
import { LanguageSwitchComponent } from './language-switch';
import { LogoComponent } from './logo';

interface MenuItem {
  readonly key: string;
  readonly path: readonly string[];
}

/** A line in the account panel: it always says, in a word and a mark, what it opens. */
interface AccountItem extends MenuItem {
  readonly icon: IconName;
}

/**
 * The header. One row with the house, the search over the whole catalogue, the favourites, the
 * basket and the account; under it the main menu and a row of genres. It stays at the top of the
 * screen and gets shorter as soon as the page scrolls, so a reader keeps the search within reach
 * without losing a quarter of the screen to it. On a telephone everything folds into one panel
 * that slides in from the reading edge; nothing is hidden from a keyboard.
 */
@Component({
  selector: 'soz-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeAll()' },
  imports: [
    FormsModule,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    IconComponent,
    LogoComponent,
    LanguageSwitchComponent,
  ],
  template: `
    <header class="on-cloth no-print position-sticky top-0 z-40">
      <div
        class="shell header-row d-flex align-items-center gap-3 gap-md-6"
        [class.header-row-compact]="compact()"
      >
        <!-- The logo names the link itself, so a second label would not match its visible text. -->
        <a [routerLink]="['/', language.code()]" class="d-flex flex-shrink-0 align-items-center">
          <soz-logo [height]="compact() ? 32 : 44" />
        </a>

        <!-- Search over the whole catalogue: a genre and a word, both optional. -->
        <form
          role="search"
          class="header-search d-none min-w-0 flex-fill align-items-stretch d-md-flex"
          [attr.aria-label]="'books.filter.search' | transloco"
          (ngSubmit)="search()"
        >
          <label class="visually-hidden" for="soz-search-genre">{{ 'books.filter.genre' | transloco }}</label>
          <select
            id="soz-search-genre"
            name="genre"
            class="form-select w-auto flex-shrink-0 mw-9r"
            [ngModel]="genre()"
            (ngModelChange)="genre.set($event)"
          >
            <option value="">{{ 'books.filter.allGenres' | transloco }}</option>
            @for (option of genres(); track option.slug) {
              <option [value]="option.slug">{{ option.name }}</option>
            }
          </select>

          <span class="search-divider" aria-hidden="true"></span>

          <label class="visually-hidden" for="soz-search-q">{{ 'books.filter.search' | transloco }}</label>
          <input
            id="soz-search-q"
            name="q"
            type="search"
            class="form-control flex-fill"
            [attr.placeholder]="'books.filter.searchHint' | transloco"
            [ngModel]="term()"
            (ngModelChange)="term.set($event)"
          />
          <button
            type="submit"
            class="search-go flex-shrink-0"
            [attr.aria-label]="'action.search' | transloco"
          >
            <soz-icon name="search" [size]="20" />
          </button>
        </form>

        <div class="d-flex flex-shrink-0 align-items-center gap-2 ms-auto ms-md-0">
          <soz-language-switch
            class="d-none d-xl-block"
            [short]="true"
            [label]="'nav.language' | transloco"
          />

          <a
            [routerLink]="['/', language.code(), 'account', 'favourites']"
            class="d-none min-h-44 align-items-center px-2 d-sm-inline-flex"
            [attr.aria-label]="
              favourites.count() > 0
                ? ('nav.wishlistCount' | transloco: { count: favourites.count() })
                : ('nav.wishlist' | transloco)
            "
          >
            <span class="position-relative d-inline-flex">
              <soz-icon name="heart" [size]="24" />
              @if (favourites.count() > 0) {
                <span class="numeric cart-count" aria-hidden="true">{{ favourites.count() }}</span>
              }
            </span>
          </a>

          <a
            [routerLink]="['/', language.code(), 'cart']"
            class="d-inline-flex min-h-44 align-items-center px-2"
            [attr.aria-label]="
              cart.count() > 0
                ? ('nav.cartCount' | transloco: { count: cart.count() })
                : ('nav.cart' | transloco)
            "
          >
            <span class="position-relative d-inline-flex">
              <soz-icon name="cart" [size]="24" />
              @if (cart.count() > 0) {
                <span
                  class="numeric cart-count"
                  aria-hidden="true"
                >{{ cart.count() }}</span>
              }
            </span>
          </a>

          <!-- The account: one button that opens the reader's own pages, or the way in. -->
          <div class="position-relative" (focusout)="closeAccountOnLeave($event)">
            <button
              type="button"
              class="d-inline-flex min-h-44 align-items-center gap-2 px-2 fs-sm"
              aria-haspopup="menu"
              [attr.aria-label]="accountLabel()"
              [attr.aria-expanded]="accountOpen()"
              aria-controls="soz-account-menu"
              (click)="accountOpen.set(!accountOpen())"
            >
              <soz-icon name="user" [size]="24" />
              <span class="d-none mw-10r text-truncate d-lg-inline">{{ accountLabel() }}</span>
            </button>

            @if (accountOpen()) {
              <div
                id="soz-account-menu"
                class="position-absolute end-0 top-100 z-50 mt-1 w-56 rounded border border-line bg-paper p-2 text-ink shadow-lift"
              >
                <ul class="d-flex flex-column">
                  @for (item of accountMenu(); track item.key) {
                    <li>
                      <a
                        [routerLink]="item.path"
                        class="menu-link no-grow min-h-44 gap-2 px-2 fs-sm hover-paper-warm"
                      >
                        <soz-icon [name]="item.icon" [size]="20" />
                        {{ item.key | transloco }}
                      </a>
                    </li>
                  }
                </ul>
                @if (session.signedIn()) {
                  <button
                    type="button"
                    class="mt-1 d-flex min-h-44 w-100 align-items-center gap-2 border-top border-line px-2 text-start fs-sm hover-paper-warm"
                    (click)="signOut()"
                  >
                    <soz-icon name="sign-out" [size]="20" />
                    {{ 'action.signout' | transloco }}
                  </button>
                }
              </div>
            }
          </div>

          <button
            id="soz-menu-button"
            type="button"
            class="d-inline-flex min-h-44 align-items-center gap-2 px-2 fs-sm d-lg-none"
            [attr.aria-expanded]="open()"
            aria-controls="soz-mobile-menu"
            (click)="openMenu()"
          >
            <soz-icon name="menu" [size]="24" />
            <span class="visually-hidden">{{ 'nav.menu' | transloco }}</span>
          </button>
        </div>
      </div>

      <div class="d-none border-top border-current-15 d-lg-block">
        <div class="shell d-flex align-items-center justify-content-between gap-6">
          <nav [attr.aria-label]="'nav.main' | transloco">
            <ul class="d-flex flex-wrap align-items-center column-gap-5 row-gap-1">
              @for (item of menu; track item.key) {
                <li>
                  <a
                    [routerLink]="link(item)"
                    routerLinkActive="is-here"
                    [routerLinkActiveOptions]="{ exact: item.path.length === 0 }"
                    class="menu-link min-h-44 fs-sm"
                  >{{ item.key | transloco }}</a>
                </li>
              }
            </ul>
          </nav>

          <a [routerLink]="['/', language.code(), 'publish']" class="btn btn-gold btn-sm my-2 flex-shrink-0">
            {{ 'nav.publish' | transloco }}
          </a>
        </div>
      </div>

      <!-- The shelves of the shop, one click from every page. It makes way as soon as the
           page scrolls, so the sticky header stays a band and not a wall. -->
      @if (genres().length > 0 && !compact()) {
        <div class="d-none border-top border-current-10 d-lg-block">
          <nav class="shell d-flex align-items-center gap-4 py-1.5" [attr.aria-label]="'nav.genres' | transloco">
            <span class="eyebrow flex-shrink-0">{{ 'nav.genres' | transloco }}</span>
            <ul class="scroll-strip d-flex min-w-0 flex-fill flex-nowrap align-items-center overflow-x-auto column-gap-4">
              @for (option of genres(); track option.slug) {
                <li class="flex-shrink-0">
                  <a
                    [routerLink]="['/', language.code(), 'books']"
                    [queryParams]="{ genre: option.slug }"
                    class="menu-link min-h-36 fs-sm opacity-85 hover-opaque"
                  >{{ option.name }}</a>
                </li>
              }
            </ul>
          </nav>
        </div>
      }
    </header>

    @if (open()) {
      <div class="drawer-scrim d-lg-none" (click)="open.set(false)" aria-hidden="true"></div>
      <div
        id="soz-mobile-menu"
        class="drawer d-lg-none"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="'nav.main' | transloco"
      >
        <div class="on-cloth d-flex align-items-center justify-content-between gap-4 px-5 py-3">
          <soz-logo [height]="36" />
          <button
            type="button"
            id="soz-drawer-close"
            class="d-inline-flex min-h-44 align-items-center gap-2 px-2"
            (click)="open.set(false)"
          >
            <soz-icon name="close" [size]="24" />
            <span class="visually-hidden">{{ 'nav.close' | transloco }}</span>
          </button>
        </div>

        <form
          role="search"
          class="d-flex align-items-stretch px-5 pt-5"
          [attr.aria-label]="'books.filter.search' | transloco"
          (ngSubmit)="search()"
        >
          <label class="visually-hidden" for="soz-search-q-small">{{ 'books.filter.search' | transloco }}</label>
          <input
            id="soz-search-q-small"
            name="q"
            type="search"
            class="form-control rounded-end-0 fs-sm"
            [attr.placeholder]="'books.filter.searchHint' | transloco"
            [ngModel]="term()"
            (ngModelChange)="term.set($event)"
          />
          <button type="submit" class="btn btn-primary flex-shrink-0 rounded-start-0 px-4">
            <soz-icon name="search" [size]="18" />
            <span class="visually-hidden">{{ 'action.search' | transloco }}</span>
          </button>
        </form>

        <nav class="px-5 py-4" [attr.aria-label]="'nav.main' | transloco">
          <ul class="d-flex flex-column">
            @for (item of menu; track item.key) {
              <li>
                <a
                  [routerLink]="link(item)"
                  class="menu-link no-grow w-100 border-bottom border-line py-3"
                  (click)="open.set(false)"
                >{{ item.key | transloco }}</a>
              </li>
            }
            <li>
              <a
                [routerLink]="['/', language.code(), 'account', 'favourites']"
                class="menu-link no-grow w-100 border-bottom border-line py-3"
                (click)="open.set(false)"
              >{{ 'nav.wishlist' | transloco }}</a>
            </li>
          </ul>
        </nav>

        @if (genres().length > 0) {
          <div class="px-5 pb-4">
            <p class="eyebrow">{{ 'nav.genres' | transloco }}</p>
            <ul class="mt-3 d-flex flex-wrap gap-2">
              @for (option of genres(); track option.slug) {
                <li>
                  <a
                    [routerLink]="['/', language.code(), 'books']"
                    [queryParams]="{ genre: option.slug }"
                    class="chip"
                    (click)="open.set(false)"
                  >{{ option.name }}</a>
                </li>
              }
            </ul>
          </div>
        }

        <soz-language-switch class="mt-auto d-block border-top border-line px-5 py-4" [label]="'nav.language' | transloco" />
      </div>
    }
  `,
})
export class HeaderComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  protected readonly cart = inject(CartService);
  protected readonly favourites = inject(FavouritesService);
  private readonly api = inject(PublicApiService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly transloco = inject(TranslocoService);

  protected readonly open = signal(false);
  protected readonly accountOpen = signal(false);
  protected readonly compact = signal(false);
  protected readonly term = signal('');
  protected readonly genre = signal('');
  protected readonly genres = signal<readonly GenreRef[]>([]);

  protected readonly menu: readonly MenuItem[] = [
    { key: 'nav.home', path: [] },
    { key: 'nav.books', path: ['books'] },
    { key: 'nav.store', path: ['store'] },
    { key: 'nav.authors', path: ['authors'] },
    { key: 'nav.news', path: ['news'] },
    { key: 'nav.publish', path: ['publish'] },
    { key: 'nav.about', path: ['about'] },
    { key: 'nav.contact', path: ['contact'] },
  ];

  protected readonly accountLabel = computed(() => {
    const me = this.session.me();
    if (!this.session.signedIn()) {
      return this.transloco.translate('nav.signin');
    }
    const name = [me.firstName, me.lastName].filter(Boolean).join(' ').trim();
    return name.length > 0 ? name : (me.email ?? this.transloco.translate('nav.account'));
  });

  /** Where the account button leads, by role. The server still decides what may be read (§11). */
  protected readonly accountMenu = computed<readonly AccountItem[]>(() => {
    const code = this.language.code();
    if (!this.session.signedIn()) {
      return [
        { key: 'nav.signin', path: ['/', code, 'account', 'login'], icon: 'user' },
        { key: 'nav.register', path: ['/', code, 'account', 'register'], icon: 'edit' },
      ];
    }
    const home: AccountItem =
      this.session.role() === 'WRITER'
        ? { key: 'nav.writerPortal', path: ['/', code, 'writer'], icon: 'feather' }
        : this.session.role() === 'STAFF' || this.session.role() === 'OWNER'
          ? { key: 'nav.adminPortal', path: ['/', code, 'admin'], icon: 'dashboard' }
          : { key: 'nav.account', path: ['/', code, 'account'], icon: 'user' };
    return [
      home,
      { key: 'account.nav.orders', path: ['/', code, 'account', 'orders'], icon: 'package' },
      { key: 'nav.wishlist', path: ['/', code, 'account', 'favourites'], icon: 'heart' },
      { key: 'account.nav.profile', path: ['/', code, 'account', 'profile'], icon: 'user' },
    ];
  });

  constructor() {
    // The genre row is on every page, so the list is read once per page load and shared.
    this.api.genres().subscribe({
      next: (genres) => this.genres.set(genres),
      error: () => this.genres.set([]),
    });

    // Opening a page closes whatever was open in the header.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.open.set(false);
        this.accountOpen.set(false);
      });

    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view) {
        return;
      }
      /* As soon as the page moves at all: the band waited a hundred and twenty pixels, which is
         less than its own height, so the three rows stood over the top of the page one had just
         scrolled to. A few pixels keep it still while a phone rubber-bands. */
      /* Drawn in it stays until the page is back at the very top. Both heights are real: the
         band drops the genre strip and shrinks the mark, so the page under it is some sixty
         pixels shorter. With one line for both ways, a scroll that lands on the line makes the
         page taller, which moves the page back over the line, which makes it shorter again. */
      const onScroll = (): void => this.compact.set(view.scrollY > (this.compact() ? 0 : 8));
      onScroll();
      view.addEventListener('scroll', onScroll, { passive: true });
      this.destroyRef.onDestroy(() => view.removeEventListener('scroll', onScroll));
    });
  }

  /** The panel takes the focus with it, so a keyboard is not left behind the scrim. */
  protected openMenu(): void {
    this.open.set(true);
    this.focusLater('soz-drawer-close');
  }

  private focusLater(id: string): void {
    this.document.defaultView?.setTimeout(() => this.document.getElementById(id)?.focus(), 0);
  }

  /**
   * Escape closes whatever is open, wherever the focus happens to be, and hands the focus back
   * to the button that opened it; left alone it falls to the top of the page and a keyboard
   * has to walk the whole header again (WCAG 2.4.3).
   */
  protected closeAll(): void {
    const wasOpen = this.open();
    this.open.set(false);
    this.accountOpen.set(false);
    if (wasOpen) {
      this.focusLater('soz-menu-button');
    }
  }

  /** The panel closes when focus leaves it altogether, not when it moves inside it. */
  protected closeAccountOnLeave(event: FocusEvent): void {
    const leaving = event.relatedTarget;
    const container = event.currentTarget;
    if (!(container instanceof HTMLElement) || !(leaving instanceof Node) || !container.contains(leaving)) {
      this.accountOpen.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    this.accountOpen.set(false);
    await this.session.signOut();
    this.favourites.release();
    void this.router.navigate(['/', this.language.code()]);
  }

  protected search(): void {
    const q = this.term().trim();
    const genre = this.genre();
    this.open.set(false);
    void this.router.navigate(['/', this.language.code(), 'books'], {
      queryParams: { q: q.length > 0 ? q : null, genre: genre.length > 0 ? genre : null, page: null },
    });
  }

  protected link(item: MenuItem): unknown[] {
    return ['/', this.language.code(), ...item.path];
  }
}
