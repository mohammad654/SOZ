import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';

/** Signing in. One message for every failure, so no answer says whether an account exists. */
@Component({
  selector: 'soz-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe],
  template: `
    <div class="shell max-w-xl py-14">
      <h1>{{ 'auth.signin.title' | transloco }}</h1>
      <p class="mt-3 opacity-80">{{ 'auth.signin.intro' | transloco }}</p>

      <form class="mt-8 flex flex-col gap-5" (ngSubmit)="submit()">
        @if (problem()) {
          <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
            {{ problem() | transloco }}
          </p>
        }

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'form.email' | transloco }}</span>
          <input
            type="email"
            name="email"
            required
            autocomplete="email"
            dir="ltr"
            [(ngModel)]="email"
            class="min-h-[44px] w-full border border-line px-3 py-2"
          />
        </label>

        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-medium">{{ 'form.password' | transloco }}</span>
          <input
            type="password"
            name="password"
            required
            autocomplete="current-password"
            [(ngModel)]="password"
            class="min-h-[44px] w-full border border-line px-3 py-2"
          />
        </label>

        <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2.5 text-gold" [disabled]="busy()">
          {{ 'auth.signin.submit' | transloco }}
        </button>
      </form>

      <div class="mt-8 flex flex-col gap-2 text-sm">
        <a [routerLink]="['/', language.code(), 'account', 'forgot']" class="underline">
          {{ 'auth.forgot.link' | transloco }}
        </a>
        <a [routerLink]="['/', language.code(), 'account', 'register']" class="underline">
          {{ 'auth.register.link' | transloco }}
        </a>
      </div>
    </div>
  `,
})
export class LoginPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);

  protected email = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('auth.signin.title'),
        path: '/account/login',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected async submit(): Promise<void> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      const me = await this.session.signIn(this.email, this.password);
      const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
      if (returnTo && returnTo.startsWith('/')) {
        await this.router.navigateByUrl(returnTo);
        return;
      }
      await this.router.navigate(['/', this.language.code(), this.homeFor(me.role)]);
    } catch (error: unknown) {
      this.problem.set(ApiError.from(error).messageKey);
    } finally {
      this.busy.set(false);
    }
  }

  private homeFor(role: string | null): string {
    switch (role) {
      case 'WRITER':
        return 'writer';
      case 'STAFF':
      case 'OWNER':
        return 'admin';
      default:
        return 'account';
    }
  }
}
