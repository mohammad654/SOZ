import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { ApiService } from '../core/api/api.service';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { RevealComponent } from '../ui/reveal';

/** Registering as a reader or as a writer. Only these two roles can ever be created here. */
@Component({
  selector: 'soz-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe, RevealComponent],
  template: `
    <div class="shell section d-grid gap-12 grid-lg-34-20 align-items-lg-start">
      <div class="mw-xl">
      <h1>{{ 'auth.register.title' | transloco }}</h1>

      @if (done()) {
        <p class="mt-6 border border-ink px-4 py-3">{{ 'auth.register.sent' | transloco }}</p>
      } @else {
        <p class="mt-3 opacity-80 measure">{{ 'auth.register.intro' | transloco }}</p>

        <form class="card mt-8 d-flex flex-column gap-5 p-6 p-sm-8" (ngSubmit)="submit()">
          @if (problem()) {
            <p class="border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
              {{ problem() | transloco }}
            </p>
          }

          <div class="d-grid gap-5 grid-sm-2">
            <label class="field-row">
              <span class="form-label">{{ 'form.firstName' | transloco }}</span>
              <input
                name="firstName"
                autocomplete="given-name"
                maxlength="100"
                [(ngModel)]="firstName"
                class="form-control"
              />
            </label>
            <label class="field-row">
              <span class="form-label">{{ 'form.lastName' | transloco }}</span>
              <input
                name="lastName"
                autocomplete="family-name"
                maxlength="100"
                [(ngModel)]="lastName"
                class="form-control"
              />
            </label>
          </div>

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

          <label class="field-row">
            <span class="form-label">{{ 'form.password' | transloco }}</span>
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

          <fieldset class="d-flex flex-column gap-2">
            <legend class="fs-sm fw-medium">{{ 'auth.register.roleTitle' | transloco }}</legend>
            <label class="d-flex align-items-start gap-2">
              <input type="radio" name="role" value="READER" [(ngModel)]="role" class="mt-1" />
              <span>{{ 'auth.register.roleReader' | transloco }}</span>
            </label>
            <label class="d-flex align-items-start gap-2">
              <input type="radio" name="role" value="WRITER" [(ngModel)]="role" class="mt-1" />
              <span>{{ 'auth.register.roleWriter' | transloco }}</span>
            </label>
          </fieldset>

          <input
            type="text"
            name="website"
            tabindex="-1"
            autocomplete="off"
            aria-hidden="true"
            [(ngModel)]="website"
            class="d-none"
          />

          <label class="d-flex align-items-start gap-2">
            <input type="checkbox" name="terms" [(ngModel)]="acceptedTerms" class="mt-1" required />
            <span class="fs-sm">
              {{ 'auth.register.terms' | transloco }}
              <a [routerLink]="['/', language.code(), 'pages', 'algemene-voorwaarden']" class="link">
                {{ 'page.algemene-voorwaarden' | transloco }}
              </a>
            </span>
          </label>

          <button type="submit" class="btn btn-primary" [disabled]="busy()">
            {{ 'auth.register.submit' | transloco }}
          </button>
        </form>
      }
      </div>

      <!-- Decoration beside the form; nothing here is needed to open an account. -->
      <img
        class="photo-plate d-none aspect-3x4 d-lg-block"
        src="/images/register-aside-960.webp"
        srcset="/images/register-aside-480.webp 480w, /images/register-aside-960.webp 960w"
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
export class RegisterPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(ApiService);
  private readonly transloco = inject(TranslocoService);

  protected firstName = '';
  protected lastName = '';
  protected email = '';
  protected password = '';
  protected role: 'READER' | 'WRITER' = 'READER';
  protected website = '';
  protected acceptedTerms = false;
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly problem = signal<string | null>(null);
  private readonly openedAt = Date.now();

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('auth.register.title'),
        path: '/account/register',
        noindex: true,
      },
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
        this.api.post('/auth/register', {
          email: this.email,
          password: this.password,
          firstName: this.firstName,
          lastName: this.lastName,
          role: this.role,
          language: this.language.code(),
          acceptedTerms: this.acceptedTerms,
          website: this.website,
          formOpenedAt: this.openedAt,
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
