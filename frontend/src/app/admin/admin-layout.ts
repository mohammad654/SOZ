import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { IconComponent, IconName } from '../ui/icon';
import { LogoComponent } from '../ui/logo';
import { ScrollAreaComponent } from '../ui/scroll-area';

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
    <div class="min-h-dvh bg-paper-warm">
      <header
        class="on-cloth no-print position-sticky top-0 z-30 d-flex min-h-56 align-items-center gap-3 px-4"
      >
        <button
          type="button"
          class="d-grid min-h-44 min-w-44 place-items-center d-lg-none"
          [attr.aria-label]="'admin.menu' | transloco"
          [attr.aria-expanded]="menuOpen()"
          (click)="toggleMenu()"
        >
          <soz-icon [name]="menuOpen() ? 'close' : 'menu'" [size]="20" />
        </button>

        <a [routerLink]="link('')" class="no-grow d-flex align-items-center gap-3">
          <soz-logo [height]="26" />
          <span class="visually-hidden">{{ 'admin.menu' | transloco }}</span>
        </a>

        <span class="ms-2 d-none fs-sm opacity-80 d-sm-inline">{{ 'admin.menu' | transloco }}</span>

        <span class="flex-fill"></span>

        <a
          [routerLink]="['/', language.code()]"
          class="no-grow d-none min-h-40 align-items-center gap-2 px-2 fs-sm d-sm-flex"
        >
          <soz-icon [name]="'eye'" [size]="16" />
          {{ 'admin.viewSite' | transloco }}
        </a>
        <span class="d-none mw-16r text-truncate fs-sm opacity-80 d-md-inline" dir="ltr">
          {{ session.me().email }}
        </span>
        <button type="button" class="no-grow min-h-40 px-2 fs-sm" (click)="signOut()">
          {{ 'action.signout' | transloco }}
        </button>
      </header>

      <div class="shell shell-wide d-grid gap-8 py-8 grid-lg-side-15r">
        <nav
          [attr.aria-label]="'admin.menu' | transloco"
          class="position-lg-sticky top-lg-header align-self-lg-start"
          [class]="menuOpen() ? '' : 'd-none d-lg-block'"
        >
          @for (group of visibleGroups(); track group.key) {
            <div class="mb-6">
              <p class="fs-sm fw-medium opacity-70">
                {{ 'admin.group.' + group.key | transloco }}
              </p>
              <ul class="mt-1 d-flex flex-column">
                @for (item of group.links; track item.path) {
                  <li>
                    <a
                      [routerLink]="link(item.path)"
                      routerLinkActive="is-here-side"
                      [routerLinkActiveOptions]="{ exact: item.path === '' }"
                      class="menu-link no-grow min-h-40 gap-2 border-bottom border-line fs-sm"
                      (click)="closeMenu()"
                    >
                      <soz-icon [name]="item.icon" [size]="16" />
                      {{ 'admin.nav.' + item.key | transloco }}
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
        </nav>

        <!--
          The work column is allowed to be narrower than its content and carries the sideways
          scroll itself, so a wide table never pushes the whole page sideways on a telephone
          (Phase 22).
        -->
        <main id="main" tabindex="-1" class="min-w-0">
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

  private readonly groups: readonly AdminGroup[] = [
    {
      key: 'work',
      links: [{ key: 'dashboard', path: '', icon: 'dashboard' }],
    },
    {
      key: 'shop',
      links: [
        { key: 'orders', path: 'orders' , icon: 'package' },
        { key: 'stock', path: 'stock' , icon: 'package' },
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
        { key: 'manuscripts', path: 'manuscripts' , icon: 'pages' },
        { key: 'documents', path: 'documents' , icon: 'pages' },
      ],
    },
    {
      key: 'website',
      links: [
        { key: 'posts', path: 'posts' , icon: 'calendar' },
        { key: 'pages', path: 'pages' , icon: 'pages' },
        { key: 'messages', path: 'messages' , icon: 'mail' },
        { key: 'newsletter', path: 'newsletter' , icon: 'send' },
        { key: 'campaigns', path: 'campaigns' , icon: 'send' },
        { key: 'mail', path: 'mail' , icon: 'mail' },
      ],
    },
    {
      key: 'finance',
      links: [
        { key: 'finance', path: 'finance', ownerOnly: true, icon: 'card' },
        { key: 'agreements', path: 'finance/agreements', ownerOnly: true, icon: 'pages' },
        { key: 'costs', path: 'finance/costs', ownerOnly: true, icon: 'card' },
        { key: 'sales', path: 'finance/sales', ownerOnly: true, icon: 'package' },
        { key: 'payouts', path: 'finance/payouts', ownerOnly: true, icon: 'card' },
        { key: 'invoices', path: 'finance/invoices', ownerOnly: true, icon: 'pages' },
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
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected readonly visibleGroups = computed(() => {
    const owner = this.session.isOwner();
    return this.groups
      .map((group) => ({
        key: group.key,
        links: group.links.filter((item) => owner || !item.ownerOnly),
      }))
      .filter((group) => group.links.length > 0);
  });

  protected link(path: string): unknown[] {
    const base = ['/', this.language.code(), 'admin'];
    return path === '' ? base : [...base, path];
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigate(['/', this.language.code()]);
  }
}
