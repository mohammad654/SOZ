import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm, NgModel } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { PublicApiService } from '../core/api/public-api.service';
import { LANGUAGES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { FileUploadComponent } from '../ui/file-upload';
import { ToastService } from '../ui/toast.service';
import { PageHeadComponent } from '../ui/page-head';

/**
 * Publish with Soz (R4.5): what the house does, in which order, and the form that sends a
 * manuscript. The form says what happens to the file before it is sent, because consent is
 * asked for, not assumed (§13).
 */
@Component({
  selector: 'soz-publish-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe, FileUploadComponent, PageHeadComponent],
  template: `
    <soz-page-head
      [image]="'publish-header'"
      [heading]="'publish.title' | transloco"
      [intro]="'publish.intro' | transloco"
      [eager]="true"
    />

    <section class="shell section">
      <div class="section-head">
        <div>
          <h2>{{ 'publish.services.title' | transloco }}</h2>
          <p class="measure mt-2 opacity-85">{{ 'publish.services.intro' | transloco }}</p>
        </div>
      </div>
      <ul class="mt-8 d-grid column-gap-10 row-gap-8 grid-md-2">
        @for (service of services; track service) {
          <li class="card p-5">
            <h3 class="fs-xl">{{ 'service.' + service | transloco }}</h3>
            <p class="mt-2 measure opacity-85">{{ 'service.' + service + '.text' | transloco }}</p>
          </li>
        }
      </ul>
    </section>

    <section class="panel">
      <div class="shell section">
        <div class="section-head">
          <div>
            <h2>{{ 'publish.path.title' | transloco }}</h2>
            <p class="measure mt-2 opacity-85">{{ 'publish.path.intro' | transloco }}</p>
          </div>
        </div>
        <ol class="mt-8 d-grid column-gap-10 row-gap-6 grid-md-3">
          @for (step of steps; track step; let index = $index) {
            <li class="border-top border-2 border-ink pt-4">
              <p class="numeric fs-sm opacity-60">{{ index + 1 }} / {{ steps.length }}</p>
              <h3 class="mt-1 fs-xl">{{ 'step.' + step | transloco }}</h3>
              <p class="mt-2 opacity-85">{{ 'step.' + step + '.text' | transloco }}</p>
            </li>
          }
        </ol>
      </div>
    </section>

    <section class="shell section">
      <div class="section-head">
        <div>
          <h2>{{ 'publish.packages.title' | transloco }}</h2>
          <p class="measure mt-2 opacity-85">{{ 'publish.packages.intro' | transloco }}</p>
        </div>
      </div>
      <div class="mt-8 d-grid gap-8 grid-md-3">
        @for (bundle of packages; track bundle.key) {
          <article class="card d-flex flex-column p-6">
            <h3 class="fs-2xl">{{ 'package.' + bundle.key | transloco }}</h3>
            <p class="mt-2 opacity-85">{{ 'package.' + bundle.key + '.text' | transloco }}</p>
            <ul class="mt-4 d-flex grow flex-column gap-2 fs-sm">
              @for (item of bundle.items; track item) {
                <li class="border-bottom border-line pb-2">{{ 'service.' + item | transloco }}</li>
              }
            </ul>
            <p class="mt-4 fs-sm opacity-70">{{ 'publish.packages.priceOnRequest' | transloco }}</p>
          </article>
        }
      </div>
      <p class="mt-6 measure fs-sm opacity-70">{{ 'publish.packages.note' | transloco }}</p>
    </section>

    <section class="panel" id="manuscript">
      <div class="shell section d-grid gap-12 grid-md-1-12">
        <div>
          <h2>{{ 'publish.form.title' | transloco }}</h2>
          <p class="mt-3 measure opacity-85">{{ 'publish.form.intro' | transloco }}</p>
          <p class="mt-4 measure fs-sm opacity-70">{{ 'publish.form.privacy' | transloco }}</p>
          <a [routerLink]="['/', language.code(), 'contact']" class="link mt-4">
            {{ 'publish.form.rather' | transloco }}
          </a>
        </div>

        @if (sent()) {
          <p class="border-2 border-ink p-6" role="status">{{ 'publish.form.sent' | transloco }}</p>
        } @else {
          <form
            #manuscriptForm="ngForm"
            novalidate
            class="d-flex flex-column gap-5"
            (ngSubmit)="submit(manuscriptForm)"
          >
            @if (problem()) {
              <p class="border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
                {{ problem() | transloco }}
              </p>
            }

            <label class="field-row">
              <span class="form-label">{{ 'form.name' | transloco }}</span>
              <input
                #name="ngModel"
                name="name"
                required
                maxlength="120"
                autocomplete="name"
                [(ngModel)]="form.name"
                class="form-control"
                [class.is-invalid]="shows(name)"
                [attr.aria-invalid]="shows(name) || null"
              />
              @if (shows(name)) {
                <p class="invalid-feedback d-block mb-0">{{ 'form.error.name' | transloco }}</p>
              }
            </label>

            <div class="d-grid gap-5 grid-md-2">
              <label class="field-row">
                <span class="form-label">{{ 'form.email' | transloco }}</span>
                <input
                  #email="ngModel"
                  type="email"
                  name="email"
                  required
                  email
                  maxlength="254"
                  dir="ltr"
                  autocomplete="email"
                  [(ngModel)]="form.email"
                  class="form-control"
                  [class.is-invalid]="shows(email)"
                  [attr.aria-invalid]="shows(email) || null"
                />
                @if (shows(email)) {
                  <p class="invalid-feedback d-block mb-0">{{ 'form.error.email' | transloco }}</p>
                }
              </label>
              <label class="field-row">
                <span class="form-label">{{ 'form.phone' | transloco }}</span>
                <input
                  #phone="ngModel"
                  type="tel"
                  name="phone"
                  maxlength="40"
                  pattern="[0-9+()\\s-]{6,40}"
                  dir="ltr"
                  autocomplete="tel"
                  [(ngModel)]="form.phone"
                  class="form-control"
                  [class.is-invalid]="shows(phone)"
                  [attr.aria-invalid]="shows(phone) || null"
                />
                @if (shows(phone)) {
                  <p class="invalid-feedback d-block mb-0">{{ 'form.error.phone' | transloco }}</p>
                }
              </label>
            </div>

            <label class="field-row">
              <span class="form-label">{{ 'publish.form.bookTitle' | transloco }}</span>
              <input
                #title="ngModel"
                name="title"
                required
                maxlength="200"
                [(ngModel)]="form.title"
                class="form-control"
                [class.is-invalid]="shows(title)"
                [attr.aria-invalid]="shows(title) || null"
              />
              @if (shows(title)) {
                <p class="invalid-feedback d-block mb-0">{{ 'form.error.title' | transloco }}</p>
              }
            </label>

            <div class="d-grid gap-5 grid-md-2">
              <label class="field-row">
                <span class="form-label">{{ 'publish.form.bookLanguage' | transloco }}</span>
                <select
                  name="bookLanguage"
                  [(ngModel)]="form.bookLanguage"
                  class="form-select"
                >
                  @for (option of bookLanguages; track option) {
                    <option [value]="option">{{ 'language.' + option | transloco }}</option>
                  }
                  <option value="other">{{ 'language.other' | transloco }}</option>
                </select>
              </label>
              <label class="field-row">
                <span class="form-label">{{ 'publish.form.genre' | transloco }}</span>
                <input
                  name="genre"
                  maxlength="80"
                  [(ngModel)]="form.genre"
                  class="form-control"
                />
              </label>
            </div>

            <label class="field-row">
              <span class="form-label">{{ 'publish.form.summary' | transloco }}</span>
              <textarea
                name="summary"
                rows="6"
                maxlength="4000"
                dir="auto"
                [(ngModel)]="form.summary"
                class="form-control"
              ></textarea>
            </label>

            <div>
              <soz-file-upload
                [label]="'publish.form.file' | transloco"
                [hint]="'publish.form.fileHint' | transloco"
                (chosen)="file.set($event)"
              />
              @if (submitted() && !file()) {
                <p class="invalid-feedback d-block mb-0">{{ 'error.file.required' | transloco }}</p>
              }
            </div>

            <div>
              <label class="d-flex align-items-start gap-3">
                <input
                  #consent="ngModel"
                  type="checkbox"
                  name="consent"
                  required
                  class="mt-1 size-5"
                  [(ngModel)]="form.consent"
                  [class.is-invalid]="shows(consent)"
                  [attr.aria-invalid]="shows(consent) || null"
                />
                <span class="fs-sm">{{ 'publish.form.consent' | transloco }}</span>
              </label>
              @if (shows(consent)) {
                <p class="invalid-feedback d-block mb-0">{{ 'error.consent.required' | transloco }}</p>
              }
            </div>

            <label class="d-none" aria-hidden="true">
              <span>{{ 'form.trap' | transloco }}</span>
              <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" />
            </label>

            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="busy()"
            >
              {{ 'publish.form.submit' | transloco }}
            </button>
          </form>
        }
      </div>
    </section>
  `,
})
export class PublishPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly toasts = inject(ToastService);

  protected readonly services = [
    'translation-books',
    'translation-documents',
    'editing',
    'design',
    'printing',
    'isbn',
    'promotion',
  ];

  protected readonly steps = [
    'intake',
    'editing',
    'design',
    'isbn',
    'printing',
    'promotion',
    'events',
  ];

  protected readonly packages = [
    { key: 'basic', items: ['editing', 'design', 'isbn'] },
    { key: 'complete', items: ['editing', 'design', 'isbn', 'printing', 'promotion'] },
    { key: 'translation', items: ['translation-books', 'editing', 'design'] },
  ];

  protected readonly bookLanguages = LANGUAGES.map((language) => language.code);
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly file = signal<File | null>(null);
  /** Once the button has been pressed, every field says what is wrong with it, not only the
      ones that were touched. */
  protected readonly submitted = signal(false);

  protected form = {
    name: '',
    email: '',
    phone: '',
    title: '',
    bookLanguage: this.language.code(),
    genre: '',
    summary: '',
    consent: false,
    website: '',
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('publish.seo.title'),
        description: this.transloco.translate('publish.seo.description'),
        path: '/publish',
      },
      this.language.code(),
    );
  }

  /** A field speaks up once someone has been in it, or once the whole form has been sent. */
  protected shows(field: NgModel): boolean {
    return field.invalid === true && (field.touched === true || this.submitted());
  }

  protected submit(form: NgForm): void {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.busy()) {
      return;
    }
    this.submitted.set(true);
    const chosen = this.file();
    if (form.invalid === true || !chosen) {
      return;
    }

    const data = new FormData();
    data.append(
      'form',
      new Blob([JSON.stringify({ ...this.form, language: this.language.code() })], {
        type: 'application/json',
      }),
    );
    data.append('file', chosen, chosen.name);

    this.busy.set(true);
    this.problem.set(null);
    this.api.sendManuscript(data).subscribe({
      next: () => {
        this.busy.set(false);
        this.sent.set(true);
        this.toasts.show(this.transloco.translate('publish.form.sent'));
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        this.problem.set(ApiError.from(cause).messageKey);
      },
    });
  }
}
