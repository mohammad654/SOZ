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
import { RevealComponent } from '../ui/reveal';

/** Setting a new password with the link from the mail. The link works once. */
@Component({
  selector: 'soz-reset-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe, RevealComponent],
  template: `
    <div class="shell section mw-xl">
      <h1>{{ 'auth.reset.title' | transloco }}</h1>

      @if (done()) {
        <p class="mt-6 border border-ink px-4 py-3">{{ 'auth.reset.done' | transloco }}</p>
        <a
          [routerLink]="['/', language.code(), 'account', 'login']"
          class="btn btn-primary btn-sm mt-6"
        >{{ 'auth.signin.submit' | transloco }}</a>
      } @else {
        <form class="card mt-8 d-flex flex-column gap-5 p-6 p-sm-8" (ngSubmit)="submit()">
          @if (problem()) {
            <p class="border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }
          <label class="field-row">
            <span class="form-label">{{ 'auth.reset.newPassword' | transloco }}</span>
            <span class="position-relative d-flex">
              <input
                #pwField
                type="password"
                name="password"
                required
                minlength="10"
                autocomplete="new-password"
                [(ngModel)]="password"
                class="form-control pe-12"
              />
              <soz-reveal [field]="pwField" />
            </span>
            <span class="fs-sm opacity-75">{{ 'auth.password.rule' | transloco }}</span>
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="busy()">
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
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.busy()) {
      return;
    }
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
