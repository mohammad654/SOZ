import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { IconComponent, IconName } from '../ui/icon';
import { LogoComponent } from '../ui/logo';
import { ScrollAreaComponent } from '../ui/scroll-area';

/** Where the admin's coat is remembered, on this machine alone. */
const ADMIN_COAT = 'soz.admin.coat';

function readDarkCoat(): boolean {
  return typeof localStorage !== 'undefined' && localStorage.getItem(ADMIN_COAT) === 'dark';
}

interface AdminLink {
  readonly key: string;
  readonly path: string;
  readonly icon: IconName;
  readonly ownerOnly?: boolean;
}

interface AdminGroup {
  readonly key: string;
  readonly links: readonly AdminLink[];
}

/**
 * The frame around the admin: a band across the top that says where you are and who you are, and
 * a column of work down the reading edge, grouped the way the work is grouped — the shop, the
 * books, the publishing house, the website, and what only the owner may see. The admin is a
 * screen of its own: the website's header and footer are not above it, and "View the site" in
 * the band is the way back (Phase 36).
 *
 * One frame for every admin screen. Under a laptop the column folds into the band and opens as a
 * menu, so a telephone keeps the whole width for the work itself.
 */
@Component({
  selector: 'soz-admin-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TranslocoPipe,
    ScrollAreaComponent,
    IconComponent,
    LogoComponent,
  ],
  template: `
    <div class="admin-shell min-h-dvh" [attr.data-admin-theme]="dark() ? 'dark' : 'light'">
      <header class="admin-bar no-print">
        <!-- The name of the house and the handle that draws the column in stand together; with
             the column drawn in the word goes and the handle moves up to the mark. -->
        <div class="admin-brand no-grow" [class.admin-brand-tight]="sideHidden()">
          <a [routerLink]="link('')" class="d-flex align-items-center gap-2 no-grow">
            <soz-logo [height]="26" />
            @if (!sideHidden()) {
              <!-- On the smallest screen the mark says it on its own. -->
              <span class="d-none d-sm-inline fs-sm fw-semibold">{{ 'admin.menu' | transloco }}</span>
            }
          </a>

          <button
            type="button"
            class="admin-round"
            [attr.aria-label]="'admin.menu' | transloco"
            [attr.aria-expanded]="menuOpen()"
            (click)="toggleMenu()"
          >
            <soz-icon [name]="'menu'" [size]="20" />
          </button>
        </div>

        <!-- The search sifts the column of work, so a screen is reached by name, not by eye.
             From a wide screen on it stands in the middle of the band. -->
        <label class="admin-search">
          <span class="visually-hidden">{{ 'admin.search' | transloco }}</span>
          <soz-icon class="admin-search-mark" [name]="'search'" [size]="18" />
          <input
            type="search"
            name="adminSearch"
            autocomplete="off"
            [value]="query()"
            [attr.placeholder]="'admin.search' | transloco"
            (input)="onSearch($event)"
          />
        </label>

        <span class="flex-fill"></span>

        <!-- The admin panel wears paper or ink; the choice stays on this machine. -->
        <button
          type="button"
          class="admin-round no-grow"
          [attr.title]="(dark() ? 'admin.theme.light' : 'admin.theme.dark') | transloco"
          [attr.aria-label]="(dark() ? 'admin.theme.light' : 'admin.theme.dark') | transloco"
          [attr.aria-pressed]="dark()"
          (click)="toggleTheme()"
        >
          <soz-icon [name]="dark() ? 'sun' : 'moon'" [size]="18" />
        </button>

        <a
          [routerLink]="['/', language.code()]"
          class="admin-round no-grow"
          [attr.title]="'admin.viewSite' | transloco"
          [attr.aria-label]="'admin.viewSite' | transloco"
        >
          <soz-icon [name]="'eye'" [size]="18" />
        </a>
        <span class="admin-face" [attr.title]="session.me().email">{{ initial() }}</span>
        <button
          type="button"
          class="btn btn-light btn-sm no-grow d-inline-flex align-items-center gap-2"
          [attr.title]="'action.signout' | transloco"
          (click)="signOut()"
        >
          <soz-icon [name]="'sign-out'" [size]="18" />
          <span class="d-none d-sm-inline">{{ 'action.signout' | transloco }}</span>
        </button>
      </header>

      <div class="admin-body" [class.admin-body-wide]="sideHidden()">
        <nav
          [attr.aria-label]="'admin.menu' | transloco"
          class="admin-side"
          [class]="menuOpen() ? '' : 'd-none d-lg-block'"
          [class.admin-side-rail]="sideHidden()"
        >
          @for (group of visibleGroups(); track group.key) {
            <div class="mb-3">
              <p class="admin-group-label">{{ 'admin.group.' + group.key | transloco }}</p>
              <ul class="mt-1 d-flex flex-column gap-1">
                @for (item of group.links; track item.path) {
                  <li>
                    <a
                      [routerLink]="link(item.path)"
                      routerLinkActive="admin-link-here"
                      [routerLinkActiveOptions]="{ exact: item.path === '' }"
                      class="admin-link no-grow"
                      [attr.title]="sideHidden() ? ('admin.nav.' + item.key | transloco) : null"
                      (click)="closeMenu()"
                    >
                      <soz-icon [name]="item.icon" [size]="18" />
                      <span class="admin-link-text">{{ 'admin.nav.' + item.key | transloco }}</span>
                    </a>
                  </li>
                }
              </ul>
            </div>
          } @empty {
            <p class="p-3 fs-sm opacity-70">{{ 'admin.searchNothing' | transloco }}</p>
          }
        </nav>

        <!--
          The work column is allowed to be narrower than its content and carries the sideways
          scroll itself, so a wide table never pushes the whole page sideways on a telephone
          (Phase 22).
        -->
        <main id="main" tabindex="-1" class="admin-main min-w-0">
          <soz-scroll-area>
            <router-outlet />
          </soz-scroll-area>
        </main>
      </div>
    </div>
  `,
})
export class AdminLayoutComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly transloco = inject(TranslocoService);

  private readonly groups: readonly AdminGroup[] = [
    {
      key: 'work',
      links: [{ key: 'dashboard', path: '', icon: 'dashboard' }],
    },
    {
      key: 'shop',
      links: [
        { key: 'orders', path: 'orders' , icon: 'package' },
        { key: 'stock', path: 'stock' , icon: 'grid' },
        { key: 'discounts', path: 'discounts' , icon: 'card' },
        { key: 'shipping', path: 'shipping' , icon: 'truck' },
        { key: 'withdrawals', path: 'withdrawals' , icon: 'return' },
      ],
    },
    {
      key: 'catalogue',
      links: [
        { key: 'books', path: 'books' , icon: 'book' },
        { key: 'authors', path: 'authors' , icon: 'users' },
        { key: 'genres', path: 'genres' , icon: 'list' },
        { key: 'reviews', path: 'reviews' , icon: 'star' },
      ],
    },
    {
      key: 'publishing',
      links: [
        { key: 'projects', path: 'projects' , icon: 'feather' },
        { key: 'manuscripts', path: 'manuscripts' , icon: 'book-open' },
        { key: 'documents', path: 'documents' , icon: 'pages' },
      ],
    },
    {
      key: 'website',
      links: [
        { key: 'posts', path: 'posts' , icon: 'calendar' },
        { key: 'pages', path: 'pages' , icon: 'pages' },
        { key: 'messages', path: 'messages' , icon: 'mail' },
        { key: 'newsletter', path: 'newsletter' , icon: 'users' },
        { key: 'campaigns', path: 'campaigns' , icon: 'send' },
        { key: 'mail', path: 'mail' , icon: 'clock' },
      ],
    },
    {
      key: 'finance',
      links: [
        { key: 'finance', path: 'finance', ownerOnly: true, icon: 'card' },
        { key: 'agreements', path: 'finance/agreements', ownerOnly: true, icon: 'pages' },
        { key: 'costs', path: 'finance/costs', ownerOnly: true, icon: 'card' },
        { key: 'sales', path: 'finance/sales', ownerOnly: true, icon: 'bag' },
        { key: 'payouts', path: 'finance/payouts', ownerOnly: true, icon: 'card' },
        { key: 'invoices', path: 'finance/invoices', ownerOnly: true, icon: 'hash' },
        { key: 'reports', path: 'finance/reports', ownerOnly: true, icon: 'dashboard' },
      ],
    },
    {
      key: 'owner',
      links: [
        { key: 'users', path: 'users', ownerOnly: true, icon: 'users' },
        { key: 'audit', path: 'audit', ownerOnly: true, icon: 'shield' },
      ],
    },
  ];

  /** Shut on a telephone, open on a laptop, where the column is always there. */
  protected readonly menuOpen = signal(false);

  /** On a laptop the button draws the column in to its signs alone, and out again. */
  protected readonly sideHidden = signal(false);

  /** What was typed in the band's search; it sifts the column of work and nothing else. */
  protected readonly query = signal('');

  /** Paper or ink, for the admin alone, remembered on this machine. */
  protected readonly dark = signal(readDarkCoat());

  /** The first letter of the address, in the circle on the band. */
  protected readonly initial = computed(() => (this.session.me().email ?? '').charAt(0) || '?');

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
    this.sideHidden.update((hidden) => !hidden);
  }

  protected toggleTheme(): void {
    const dark = !this.dark();
    this.dark.set(dark);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADMIN_COAT, dark ? 'dark' : 'light');
    }
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected readonly visibleGroups = computed(() => {
    const owner = this.session.isOwner();
    const needle = this.query().trim().toLowerCase();
    return this.groups
      .map((group) => ({
        key: group.key,
        links: group.links.filter(
          (item) =>
            (owner || !item.ownerOnly) && (needle === '' || this.matches(item.key, needle)),
        ),
      }))
      .filter((group) => group.links.length > 0);
  });

  /** A link stays when its own name carries what was typed. */
  private matches(key: string, needle: string): boolean {
    return this.transloco.translate('admin.nav.' + key).toLowerCase().includes(needle);
  }

  protected link(path: string): unknown[] {
    const base = ['/', this.language.code(), 'admin'];
    return path === '' ? base : [...base, path];
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigate(['/', this.language.code()]);
  }
}
