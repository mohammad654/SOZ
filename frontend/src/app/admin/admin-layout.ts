import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { ScrollAreaComponent } from '../ui/scroll-area';

interface AdminLink {
  readonly key: string;
  readonly path: string;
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
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslocoPipe, ScrollAreaComponent],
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
                    routerLinkActive="font-semibold underline"
                    [routerLinkActiveOptions]="{ exact: item.path === '' }"
                    class="flex min-h-[40px] items-center border-b border-line text-sm"
                  >{{ 'admin.nav.' + item.key | transloco }}</a>
                </li>
              }
            </ul>
          </div>
        }

        <button type="button" class="mt-8 min-h-[44px] underline" (click)="signOut()">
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
      links: [{ key: 'dashboard', path: '' }],
    },
    {
      key: 'shop',
      links: [
        { key: 'orders', path: 'orders' },
        { key: 'stock', path: 'stock' },
        { key: 'discounts', path: 'discounts' },
        { key: 'shipping', path: 'shipping' },
        { key: 'withdrawals', path: 'withdrawals' },
      ],
    },
    {
      key: 'catalogue',
      links: [
        { key: 'books', path: 'books' },
        { key: 'authors', path: 'authors' },
        { key: 'genres', path: 'genres' },
        { key: 'reviews', path: 'reviews' },
      ],
    },
    {
      key: 'publishing',
      links: [
        { key: 'projects', path: 'projects' },
        { key: 'manuscripts', path: 'manuscripts' },
        { key: 'documents', path: 'documents' },
      ],
    },
    {
      key: 'website',
      links: [
        { key: 'posts', path: 'posts' },
        { key: 'pages', path: 'pages' },
        { key: 'messages', path: 'messages' },
        { key: 'newsletter', path: 'newsletter' },
        { key: 'campaigns', path: 'campaigns' },
        { key: 'mail', path: 'mail' },
      ],
    },
    {
      key: 'finance',
      links: [
        { key: 'finance', path: 'finance', ownerOnly: true },
        { key: 'agreements', path: 'finance/agreements', ownerOnly: true },
        { key: 'costs', path: 'finance/costs', ownerOnly: true },
        { key: 'sales', path: 'finance/sales', ownerOnly: true },
        { key: 'payouts', path: 'finance/payouts', ownerOnly: true },
        { key: 'invoices', path: 'finance/invoices', ownerOnly: true },
        { key: 'reports', path: 'finance/reports', ownerOnly: true },
      ],
    },
    {
      key: 'owner',
      links: [
        { key: 'users', path: 'users', ownerOnly: true },
        { key: 'audit', path: 'audit', ownerOnly: true },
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
