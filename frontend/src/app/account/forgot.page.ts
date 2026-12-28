import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { ApiService } from '../core/api/api.service';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';

/** Asking for a new password. The answer is the same whether or not the address is known. */
@Component({
  selector: 'soz-forgot-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe],
  template: `
    <div class="shell section mw-xl">
      <h1>{{ 'auth.forgot.title' | transloco }}</h1>

      @if (done()) {
        <p class="mt-6 border border-ink px-4 py-3">{{ 'auth.forgot.sent' | transloco }}</p>
      } @else {
        <p class="mt-3 measure opacity-80">{{ 'auth.forgot.intro' | transloco }}</p>
        <form class="card mt-8 d-flex flex-column gap-5 p-6 p-sm-8" (ngSubmit)="submit()">
          @if (problem()) {
            <p class="border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }
          <label class="field-row">
            <span class="form-label">{{ 'form.email' | transloco }}</span>
            <input
              type="email"
              name="email"
              required
              dir="ltr"
              autocomplete="email"
              [(ngModel)]="email"
              class="form-control"
            />
          </label>
          <input
            type="text"
            name="website"
            tabindex="-1"
            autocomplete="off"
            aria-hidden="true"
            [(ngModel)]="website"
            class="d-none"
          />
          <button type="submit" class="btn btn-primary" [disabled]="busy()">
            {{ 'auth.forgot.submit' | transloco }}
          </button>
        </form>
      }
    </div>
  `,
})
export class ForgotPageComponent {
  private readonly api = inject(ApiService);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);

  protected email = '';
  protected website = '';
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly problem = signal<string | null>(null);

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('auth.forgot.title'), path: '/account/forgot', noindex: true },
      this.language.code(),
    );
  }

  protected async submit(): Promise<void> {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    try {
      await firstValueFrom(
        this.api.post('/auth/forgot', {
          email: this.email,
          language: this.language.code(),
          website: this.website,
        }),
      );
      this.done.set(true);
    } catch (error: unknown) {
      this.problem.set(ApiError.from(error).messageKey);
    } finally {
      this.busy.set(false);
    }
  }
}
