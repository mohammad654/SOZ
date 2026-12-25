import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { RevealComponent } from '../ui/reveal';

/** Signing in. One message for every failure, so no answer says whether an account exists. */
@Component({
  selector: 'soz-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe, RevealComponent],
  template: `
    <div class="shell section grid gap-12 lg:grid-cols-[minmax(0,34rem)_20rem] lg:items-start">
      <div class="max-w-xl">
      <h1>{{ 'auth.signin.title' | transloco }}</h1>
      <p class="mt-3 opacity-80">{{ 'auth.signin.intro' | transloco }}</p>

      <form class="card-framed mt-8 flex flex-col gap-5 p-6 sm:p-8" (ngSubmit)="submit()">
        @if (problem()) {
          <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
            {{ problem() | transloco }}
          </p>
        }

        <label class="field-row">
          <span class="label">{{ 'form.email' | transloco }}</span>
          <input
            type="email"
            name="email"
            required
            autocomplete="email"
            dir="ltr"
            [(ngModel)]="email"
            class="field"
          />
        </label>

        <label class="field-row">
          <span class="label">{{ 'form.password' | transloco }}</span>
          <span class="relative flex">
            <input
              #pwField
              type="password"
              name="password"
              required
              autocomplete="current-password"
              [(ngModel)]="password"
              class="field pe-12"
            />
            <soz-reveal [field]="pwField" />
          </span>
        </label>

        <button type="submit" class="btn btn-primary" [disabled]="busy()">
          {{ 'auth.signin.submit' | transloco }}
        </button>
      </form>

      <div class="mt-8 flex flex-col gap-2 text-sm">
        <a [routerLink]="['/', language.code(), 'account', 'forgot']" class="link">
          {{ 'auth.forgot.link' | transloco }}
        </a>
        <a [routerLink]="['/', language.code(), 'account', 'register']" class="link">
          {{ 'auth.register.link' | transloco }}
        </a>
      </div>
      </div>

      <!-- Decoration beside the form; nothing here is needed to sign in. -->
      <img
        class="photo-plate hidden aspect-[3/4] lg:block"
        src="/images/signin-aside-960.webp"
        srcset="/images/signin-aside-480.webp 480w, /images/signin-aside-960.webp 960w"
        sizes="20rem"
        alt=""
        width="960"
        height="1280"
        loading="lazy"
        decoding="async"
      />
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
