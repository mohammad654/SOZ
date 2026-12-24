import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { ApiService } from '../core/api/api.service';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';

/** Setting a new password with the link from the mail. The link works once. */
@Component({
  selector: 'soz-reset-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe],
  template: `
    <div class="shell max-w-xl py-14">
      <h1>{{ 'auth.reset.title' | transloco }}</h1>

      @if (done()) {
        <p class="mt-6 border border-ink px-4 py-3">{{ 'auth.reset.done' | transloco }}</p>
        <a
          [routerLink]="['/', language.code(), 'account', 'login']"
          class="mt-6 inline-flex min-h-[44px] items-center bg-cloth px-5 py-2.5 text-gold"
        >{{ 'auth.signin.submit' | transloco }}</a>
      } @else {
        <form class="mt-8 flex flex-col gap-5" (ngSubmit)="submit()">
          @if (problem()) {
            <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'auth.reset.newPassword' | transloco }}</span>
            <input
              type="password"
              name="password"
              required
              minlength="10"
              autocomplete="new-password"
              [(ngModel)]="password"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
            <span class="text-sm opacity-75">{{ 'auth.password.rule' | transloco }}</span>
          </label>
          <button type="submit" class="min-h-[44px] bg-cloth px-5 py-2.5 text-gold" [disabled]="busy()">
            {{ 'auth.reset.submit' | transloco }}
          </button>
        </form>
      }
    </div>
  `,
})
export class ResetPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionService);
  private readonly transloco = inject(TranslocoService);

  protected password = '';
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly problem = signal<string | null>(null);

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('auth.reset.title'), path: '/account/reset', noindex: true },
      this.language.code(),
    );
  }

  protected async submit(): Promise<void> {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.problem.set('error.auth.token.invalid');
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    try {
      await firstValueFrom(this.api.post('/auth/reset', { token, password: this.password }));
      // Every session of this account has ended on the server; forget what the browser knew.
      this.session.clear();
      this.done.set(true);
    } catch (error: unknown) {
      this.problem.set(ApiError.from(error).messageKey);
    } finally {
      this.busy.set(false);
    }
  }
}
