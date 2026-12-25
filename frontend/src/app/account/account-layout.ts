import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/i18n/language.service';
import { SessionService } from '../core/session.service';
import { ScrollAreaComponent } from '../ui/scroll-area';
import { IconComponent, IconName } from '../ui/icon';

/**
 * The frame around the reader portal: one list of its own pages, so the visitor always knows
 * where they are. The server decides what may be read; this menu only shows the way.
 */
@Component({
  selector: 'soz-account-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslocoPipe, ScrollAreaComponent, IconComponent],
  template: `
    <div class="shell section-tight grid gap-10 md:grid-cols-[220px_1fr]">
      <nav [attr.aria-label]="'account.menu' | transloco">
        <p class="text-sm opacity-70">{{ 'account.signedInAs' | transloco }}</p>
        <p class="font-medium break-words" dir="ltr">{{ session.me()?.email }}</p>
        <ul class="mt-6 flex flex-col">
          @for (item of items; track item.path) {
            <li>
              <a
                [routerLink]="link(item.path)"
                routerLinkActive="is-here-side"
                [routerLinkActiveOptions]="{ exact: item.path === '' }"
                class="menu-link no-grow min-h-[44px] gap-2 border-b border-line"
              >
                <soz-icon [name]="item.icon" [size]="20" />
                {{ 'account.nav.' + item.key | transloco }}
              </a>
            </li>
          }
        </ul>
        <button type="button" class="btn btn-quiet mt-6" (click)="signOut()">
          <soz-icon name="sign-out" [size]="20" />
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
export class AccountLayoutComponent {
  protected readonly language = inject(LanguageService);
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected readonly items: readonly { key: string; path: string; icon: IconName }[] = [
    { key: 'overview', path: '', icon: 'dashboard' },
    { key: 'orders', path: 'orders', icon: 'package' },
    { key: 'favourites', path: 'favourites', icon: 'heart' },
    { key: 'offers', path: 'offers', icon: 'card' },
    { key: 'reviews', path: 'reviews', icon: 'star' },
    { key: 'invitations', path: 'invitations', icon: 'mail' },
    { key: 'profile', path: 'profile', icon: 'user' },
  ];

  protected link(path: string): unknown[] {
    const base = ['/', this.language.code(), 'account'];
    return path === '' ? base : [...base, path];
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigate(['/', this.language.code()]);
  }
}
