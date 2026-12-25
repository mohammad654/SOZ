import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { IconComponent, IconName } from '../ui/icon';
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
 * The frame around the admin. The menu is grouped the way the work is grouped: the shop, the
 * books, the publishing house, the website, and what only the owner may see.
 */
@Component({
  selector: 'soz-admin-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslocoPipe, ScrollAreaComponent, IconComponent],
  template: `
    <div class="shell grid gap-10 py-10 lg:grid-cols-[230px_1fr]">
      <nav [attr.aria-label]="'admin.menu' | transloco">
        <p class="font-[family-name:var(--font-display)] text-xl">{{ 'admin.menu' | transloco }}</p>
        <p class="mt-1 text-sm break-words opacity-70" dir="ltr">{{ session.me().email }}</p>

        @for (group of visibleGroups(); track group.key) {
          <div class="mt-6">
            <p class="text-sm font-medium opacity-70">{{ 'admin.group.' + group.key | transloco }}</p>
            <ul class="mt-1 flex flex-col">
              @for (item of group.links; track item.path) {
                <li>
                  <a
                    [routerLink]="link(item.path)"
                    routerLinkActive="is-here-side"
                    [routerLinkActiveOptions]="{ exact: item.path === '' }"
                    class="menu-link no-grow min-h-[40px] gap-2 border-b border-line text-sm"
                  >
                    <soz-icon [name]="item.icon" [size]="16" />
                    {{ 'admin.nav.' + item.key | transloco }}
                  </a>
                </li>
              }
            </ul>
          </div>
        }

        <button type="button" class="link mt-8 min-h-[44px]" (click)="signOut()">
          {{ 'action.signout' | transloco }}
        </button>
      </nav>

      <!--
        The work column is allowed to be narrower than its content and carries the sideways
        scroll itself, so a wide table never pushes the whole page sideways on a telephone
        (Phase 22).
      -->
      <soz-scroll-area>
        <router-outlet />
      </soz-scroll-area>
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
