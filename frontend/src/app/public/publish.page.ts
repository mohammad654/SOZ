import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { PublicApiService } from '../core/api/public-api.service';
import { LANGUAGES } from '../core/i18n/languages';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';
import { FileUploadComponent } from '../ui/file-upload';
import { ToastService } from '../ui/toast.service';

/**
 * Publish with Soz (R4.5): what the house does, in which order, and the form that sends a
 * manuscript. The form says what happens to the file before it is sent, because consent is
 * asked for, not assumed (§13).
 */
@Component({
  selector: 'soz-publish-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslocoPipe, FileUploadComponent],
  template: `
    <section class="on-cloth">
      <div class="shell py-16">
        <h1 class="max-w-3xl">{{ 'publish.title' | transloco }}</h1>
        <p class="mt-5 measure text-lg opacity-90">{{ 'publish.intro' | transloco }}</p>
      </div>
    </section>

    <section class="shell py-16">
      <h2>{{ 'publish.services.title' | transloco }}</h2>
      <p class="mt-3 measure opacity-85">{{ 'publish.services.intro' | transloco }}</p>
      <ul class="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
        @for (service of services; track service) {
          <li class="border-t border-line pt-4">
            <h3 class="text-xl">{{ 'service.' + service | transloco }}</h3>
            <p class="mt-2 measure opacity-85">{{ 'service.' + service + '.text' | transloco }}</p>
          </li>
        }
      </ul>
    </section>

    <section class="bg-paper-warm">
      <div class="shell py-16">
        <h2>{{ 'publish.path.title' | transloco }}</h2>
        <p class="mt-3 measure opacity-85">{{ 'publish.path.intro' | transloco }}</p>
        <ol class="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-3">
          @for (step of steps; track step; let index = $index) {
            <li class="border-t-2 border-ink pt-4">
              <p class="numeric text-sm opacity-60">{{ index + 1 }} / {{ steps.length }}</p>
              <h3 class="mt-1 text-xl">{{ 'step.' + step | transloco }}</h3>
              <p class="mt-2 opacity-85">{{ 'step.' + step + '.text' | transloco }}</p>
            </li>
          }
        </ol>
      </div>
    </section>

    <section class="shell py-16">
      <h2>{{ 'publish.packages.title' | transloco }}</h2>
      <p class="mt-3 measure opacity-85">{{ 'publish.packages.intro' | transloco }}</p>
      <div class="mt-8 grid gap-8 md:grid-cols-3">
        @for (bundle of packages; track bundle.key) {
          <article class="flex flex-col border border-line p-6">
            <h3 class="text-2xl">{{ 'package.' + bundle.key | transloco }}</h3>
            <p class="mt-2 opacity-85">{{ 'package.' + bundle.key + '.text' | transloco }}</p>
            <ul class="mt-4 flex grow flex-col gap-2 text-sm">
              @for (item of bundle.items; track item) {
                <li class="border-b border-line pb-2">{{ 'service.' + item | transloco }}</li>
              }
            </ul>
            <p class="mt-4 text-sm opacity-70">{{ 'publish.packages.priceOnRequest' | transloco }}</p>
          </article>
        }
      </div>
      <p class="mt-6 measure text-sm opacity-70">{{ 'publish.packages.note' | transloco }}</p>
    </section>

    <section class="bg-paper-warm" id="manuscript">
      <div class="shell grid gap-12 py-16 md:grid-cols-[1fr_1.2fr]">
        <div>
          <h2>{{ 'publish.form.title' | transloco }}</h2>
          <p class="mt-3 measure opacity-85">{{ 'publish.form.intro' | transloco }}</p>
          <p class="mt-4 measure text-sm opacity-70">{{ 'publish.form.privacy' | transloco }}</p>
          <a [routerLink]="['/', language.code(), 'contact']" class="mt-4 inline-block underline">
            {{ 'publish.form.rather' | transloco }}
          </a>
        </div>

        @if (sent()) {
          <p class="border-2 border-ink p-6" role="status">{{ 'publish.form.sent' | transloco }}</p>
        } @else {
          <form class="flex flex-col gap-5" (ngSubmit)="submit()">
            @if (problem()) {
              <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
                {{ problem() | transloco }}
              </p>
            }

            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'form.name' | transloco }}</span>
              <input
                name="name"
                required
                maxlength="120"
                autocomplete="name"
                [(ngModel)]="form.name"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>

            <div class="grid gap-5 md:grid-cols-2">
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-medium">{{ 'form.email' | transloco }}</span>
                <input
                  type="email"
                  name="email"
                  required
                  dir="ltr"
                  autocomplete="email"
                  [(ngModel)]="form.email"
                  class="min-h-[44px] w-full border border-line px-3 py-2"
                />
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-medium">{{ 'form.phone' | transloco }}</span>
                <input
                  type="tel"
                  name="phone"
                  dir="ltr"
                  autocomplete="tel"
                  [(ngModel)]="form.phone"
                  class="min-h-[44px] w-full border border-line px-3 py-2"
                />
              </label>
            </div>

            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'publish.form.bookTitle' | transloco }}</span>
              <input
                name="title"
                required
                maxlength="200"
                [(ngModel)]="form.title"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>

            <div class="grid gap-5 md:grid-cols-2">
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-medium">{{ 'publish.form.bookLanguage' | transloco }}</span>
                <select
                  name="bookLanguage"
                  [(ngModel)]="form.bookLanguage"
                  class="min-h-[44px] w-full border border-line px-3 py-2"
                >
                  @for (option of bookLanguages; track option) {
                    <option [value]="option">{{ 'language.' + option | transloco }}</option>
                  }
                  <option value="other">{{ 'language.other' | transloco }}</option>
                </select>
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-medium">{{ 'publish.form.genre' | transloco }}</span>
                <input
                  name="genre"
                  maxlength="80"
                  [(ngModel)]="form.genre"
                  class="min-h-[44px] w-full border border-line px-3 py-2"
                />
              </label>
            </div>

            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'publish.form.summary' | transloco }}</span>
              <textarea
                name="summary"
                rows="6"
                maxlength="4000"
                dir="auto"
                [(ngModel)]="form.summary"
                class="w-full border border-line px-3 py-2"
              ></textarea>
            </label>

            <soz-file-upload
              [label]="'publish.form.file' | transloco"
              [hint]="'publish.form.fileHint' | transloco"
              (chosen)="file.set($event)"
            />

            <label class="flex items-start gap-3">
              <input type="checkbox" name="consent" class="mt-1 size-5" [(ngModel)]="form.consent" />
              <span class="text-sm">{{ 'publish.form.consent' | transloco }}</span>
            </label>

            <label class="hidden" aria-hidden="true">
              <span>{{ 'form.trap' | transloco }}</span>
              <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" />
            </label>

            <button
              type="submit"
              class="min-h-[48px] bg-cloth px-6 py-3 text-gold"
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

  protected submit(): void {
    if (!this.form.consent) {
      this.problem.set('error.consent.required');
      return;
    }
    const chosen = this.file();
    if (!chosen) {
      this.problem.set('error.file.required');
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
