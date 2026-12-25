import {
  ChangeDetectionStrategy,
  Component,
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
    <header class="on-cloth no-print sticky top-0 z-40">
      <div
        class="shell header-row flex items-center gap-3 md:gap-6"
        [class.header-row-compact]="compact()"
      >
        <!-- The logo names the link itself, so a second label would not match its visible text. -->
        <a [routerLink]="['/', language.code()]" class="flex shrink-0 items-center">
          <soz-logo [height]="compact() ? 32 : 44" />
        </a>

        <!-- Search over the whole catalogue: a genre and a word, both optional. -->
        <form
          role="search"
          class="header-search hidden min-w-0 flex-1 items-stretch md:flex"
          [attr.aria-label]="'books.filter.search' | transloco"
          (ngSubmit)="search()"
        >
          <label class="sr-only" for="soz-search-genre">{{ 'books.filter.genre' | transloco }}</label>
          <select
            id="soz-search-genre"
            name="genre"
            class="field w-auto shrink-0 max-w-[9rem] rounded-e-none"
            [ngModel]="genre()"
            (ngModelChange)="genre.set($event)"
          >
            <option value="">{{ 'books.filter.allGenres' | transloco }}</option>
            @for (option of genres(); track option.slug) {
              <option [value]="option.slug">{{ option.name }}</option>
            }
          </select>

          <label class="sr-only" for="soz-search-q">{{ 'books.filter.search' | transloco }}</label>
          <input
            id="soz-search-q"
            name="q"
            type="search"
            class="field flex-1 rounded-none border-s-0"
            [attr.placeholder]="'books.filter.searchHint' | transloco"
            [ngModel]="term()"
            (ngModelChange)="term.set($event)"
          />
          <button type="submit" class="btn btn-gold shrink-0 rounded-s-none px-5">
            <soz-icon name="search" [size]="20" />
            <span class="sr-only lg:not-sr-only">{{ 'action.search' | transloco }}</span>
          </button>
        </form>

        <div class="flex shrink-0 items-center gap-1 ms-auto md:ms-0">
          <soz-language-switch
            class="hidden xl:block"
            [short]="true"
            [label]="'nav.language' | transloco"
          />

          <a
            [routerLink]="['/', language.code(), 'account', 'favourites']"
            class="hidden min-h-[44px] items-center gap-2 px-2 text-sm sm:inline-flex"
          >
            <soz-icon name="heart" [size]="24" />
            <span class="hidden xl:inline">{{ 'nav.wishlist' | transloco }}</span>
          </a>

          <a
            [routerLink]="['/', language.code(), 'cart']"
            class="inline-flex min-h-[44px] items-center gap-2 px-2 text-sm"
          >
            <span class="relative">
              <soz-icon name="bag" [size]="24" />
              @if (cart.count() > 0) {
                <span
                  class="numeric absolute -top-1.5 -end-2 min-w-[1.1rem] bg-gold px-1 text-[0.65rem]
                         font-semibold leading-[1.1rem] text-cloth"
                  aria-hidden="true"
                >{{ cart.count() }}</span>
              }
            </span>
            <span class="hidden xl:inline">{{ 'nav.cart' | transloco }}</span>
            @if (cart.count() > 0) {
              <span class="sr-only">{{ 'nav.cartCount' | transloco: { count: cart.count() } }}</span>
            }
          </a>

          <!-- The account: one button that opens the reader's own pages, or the way in. -->
          <div class="relative" (focusout)="closeAccountOnLeave($event)">
            <button
              type="button"
              class="inline-flex min-h-[44px] items-center gap-2 px-2 text-sm"
              aria-haspopup="menu"
              [attr.aria-expanded]="accountOpen()"
              aria-controls="soz-account-menu"
              (click)="accountOpen.set(!accountOpen())"
            >
              <soz-icon name="user" [size]="24" />
              <span class="hidden max-w-[10rem] truncate lg:inline">{{ accountLabel() }}</span>
            </button>

            @if (accountOpen()) {
              <div
                id="soz-account-menu"
                class="absolute end-0 top-full z-50 mt-1 w-56 border border-line bg-paper p-2 text-ink shadow-[var(--shadow-lift)]"
              >
                <ul class="flex flex-col">
                  @for (item of accountMenu(); track item.key) {
                    <li>
                      <a
                        [routerLink]="item.path"
                        class="menu-link no-grow min-h-[44px] gap-2 px-2 text-sm hover:bg-paper-warm"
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
                    class="mt-1 flex min-h-[44px] w-full items-center gap-2 border-t border-line px-2 text-start text-sm hover:bg-paper-warm"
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
            type="button"
            class="inline-flex min-h-[44px] items-center gap-2 px-2 text-sm lg:hidden"
            [attr.aria-expanded]="open()"
            aria-controls="soz-mobile-menu"
            (click)="openMenu()"
          >
            <soz-icon name="menu" [size]="24" />
            <span class="sr-only">{{ 'nav.menu' | transloco }}</span>
          </button>
        </div>
      </div>

      <div class="hidden border-t border-current/15 lg:block">
        <div class="shell flex items-center justify-between gap-6">
          <nav [attr.aria-label]="'nav.main' | transloco">
            <ul class="flex flex-wrap items-center gap-x-5 gap-y-1">
              @for (item of menu; track item.key) {
                <li>
                  <a
                    [routerLink]="link(item)"
                    routerLinkActive="is-here"
                    [routerLinkActiveOptions]="{ exact: item.path.length === 0 }"
                    class="menu-link min-h-[44px] text-sm"
                  >{{ item.key | transloco }}</a>
                </li>
              }
            </ul>
          </nav>

          <a [routerLink]="['/', language.code(), 'publish']" class="btn btn-gold btn-sm my-2 shrink-0">
            {{ 'nav.publish' | transloco }}
          </a>
        </div>
      </div>

      <!-- The shelves of the shop, one click from every page. It makes way as soon as the
           page scrolls, so the sticky header stays a band and not a wall. -->
      @if (genres().length > 0 && !compact()) {
        <div class="hidden border-t border-current/10 lg:block">
          <nav class="shell flex items-center gap-4 py-1.5" [attr.aria-label]="'nav.genres' | transloco">
            <span class="eyebrow shrink-0">{{ 'nav.genres' | transloco }}</span>
            <ul class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
              @for (option of genres(); track option.slug) {
                <li>
                  <a
                    [routerLink]="['/', language.code(), 'books']"
                    [queryParams]="{ genre: option.slug }"
                    class="menu-link min-h-[36px] text-sm opacity-85 hover:opacity-100"
                  >{{ option.name }}</a>
                </li>
              }
            </ul>
          </nav>
        </div>
      }
    </header>

    @if (open()) {
      <div class="drawer-scrim lg:hidden" (click)="open.set(false)" aria-hidden="true"></div>
      <div
        id="soz-mobile-menu"
        class="drawer lg:hidden"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="'nav.main' | transloco"
      >
        <div class="on-cloth flex items-center justify-between gap-4 px-5 py-3">
          <soz-logo [height]="36" />
          <button
            type="button"
            id="soz-drawer-close"
            class="inline-flex min-h-[44px] items-center gap-2 px-2"
            (click)="open.set(false)"
          >
            <soz-icon name="close" [size]="24" />
            <span class="sr-only">{{ 'nav.close' | transloco }}</span>
          </button>
        </div>

        <form
          role="search"
          class="flex items-stretch px-5 pt-5"
          [attr.aria-label]="'books.filter.search' | transloco"
          (ngSubmit)="search()"
        >
          <label class="sr-only" for="soz-search-q-small">{{ 'books.filter.search' | transloco }}</label>
          <input
            id="soz-search-q-small"
            name="q"
            type="search"
            class="field rounded-e-none text-sm"
            [attr.placeholder]="'books.filter.searchHint' | transloco"
            [ngModel]="term()"
            (ngModelChange)="term.set($event)"
          />
          <button type="submit" class="btn btn-primary shrink-0 rounded-s-none px-4">
            <soz-icon name="search" [size]="18" />
            <span class="sr-only">{{ 'action.search' | transloco }}</span>
          </button>
        </form>

        <nav class="px-5 py-4" [attr.aria-label]="'nav.main' | transloco">
          <ul class="flex flex-col">
            @for (item of menu; track item.key) {
              <li>
                <a
                  [routerLink]="link(item)"
                  class="menu-link no-grow w-full border-b border-line py-3"
                  (click)="open.set(false)"
                >{{ item.key | transloco }}</a>
              </li>
            }
            <li>
              <a
                [routerLink]="['/', language.code(), 'account', 'favourites']"
                class="menu-link no-grow w-full border-b border-line py-3"
                (click)="open.set(false)"
              >{{ 'nav.wishlist' | transloco }}</a>
            </li>
          </ul>
        </nav>

        @if (genres().length > 0) {
          <div class="px-5 pb-4">
            <p class="eyebrow">{{ 'nav.genres' | transloco }}</p>
            <ul class="mt-3 flex flex-wrap gap-2">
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

        <soz-language-switch class="mt-auto block border-t border-line px-5 py-4" [label]="'nav.language' | transloco" />
      </div>
    }
  `,
})
export class HeaderComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  protected readonly cart = inject(CartService);
  private readonly api = inject(PublicApiService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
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
    return name.length > 0 ? name : (me.email ?? '');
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
      const onScroll = (): void => this.compact.set(view.scrollY > 120);
      onScroll();
      view.addEventListener('scroll', onScroll, { passive: true });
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

  /** Escape closes whatever is open, wherever the focus happens to be. */
  protected closeAll(): void {
    this.open.set(false);
    this.accountOpen.set(false);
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
