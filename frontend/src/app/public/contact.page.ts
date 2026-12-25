import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { PublicApiService } from '../core/api/public-api.service';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { ToastService } from '../ui/toast.service';

/** Contact (R4.7). Readers and businesses use the same form; the kind is a choice, not a guess. */
@Component({
  selector: 'soz-contact-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, IconComponent],
  template: `
    <div class="shell section-tight grid gap-12 md:grid-cols-[1fr_1.2fr]">
      <div>
        <h1>{{ 'contact.title' | transloco }}</h1>
        <p class="mt-3 measure opacity-85">{{ 'contact.intro' | transloco }}</p>

        @if (config.data(); as site) {
          <dl class="mt-8 flex flex-col gap-4 text-sm">
            <div>
              <dt class="flex items-center gap-2 opacity-70">
                <soz-icon name="mail" [size]="16" />
                {{ 'contact.email' | transloco }}
              </dt>
              <dd><a [href]="'mailto:' + site.contact.email" class="link" dir="ltr">{{ site.contact.email }}</a></dd>
            </div>
            @if (site.contact.phone) {
              <div>
                <dt class="flex items-center gap-2 opacity-70">
                  <soz-icon name="phone" [size]="16" />
                  {{ 'contact.phone' | transloco }}
                </dt>
                <dd><a [href]="'tel:' + site.contact.phone" class="link" dir="ltr">{{ site.contact.phone }}</a></dd>
              </div>
            }
            @if (site.contact.facebook) {
              <div>
                <dt class="opacity-70">{{ 'contact.facebook' | transloco }}</dt>
                <dd>
                  <a [href]="site.contact.facebook" rel="noopener noreferrer" target="_blank" class="link">
                    {{ 'contact.openProfile' | transloco }}
                  </a>
                </dd>
              </div>
            }
            @if (site.contact.instagram) {
              <div>
                <dt class="opacity-70">{{ 'contact.instagram' | transloco }}</dt>
                <dd>
                  <a [href]="site.contact.instagram" rel="noopener noreferrer" target="_blank" class="link">
                    {{ 'contact.openProfile' | transloco }}
                  </a>
                </dd>
              </div>
            }
          </dl>
          <p class="mt-6 measure text-sm opacity-70">{{ 'contact.answerTime' | transloco }}</p>
        }
      </div>

      @if (sent()) {
        <p class="flex items-start gap-3 border-2 border-ink p-6" role="status">
          <soz-icon name="check" [size]="20" />
          <span>{{ 'contact.sent' | transloco }}</span>
        </p>
      } @else {
        <form class="flex flex-col gap-5" (ngSubmit)="submit()">
          @if (problem()) {
            <p class="flex items-start gap-2 border border-ink px-3 py-2 text-sm font-medium" role="alert">
              <soz-icon name="error" [size]="16" />
              <span>{{ problem() | transloco }}</span>
            </p>
          }

          <fieldset class="flex flex-wrap gap-6">
            <legend class="text-sm font-medium">{{ 'contact.kind' | transloco }}</legend>
            @for (kind of kinds; track kind) {
              <label class="mt-2 flex items-center gap-2">
                <input type="radio" name="kind" class="size-4" [value]="kind" [(ngModel)]="form.kind" />
                <span>{{ 'contact.kind.' + kind | transloco }}</span>
              </label>
            }
          </fieldset>

          <label class="field-row">
            <span class="label">{{ 'form.name' | transloco }}</span>
            <input
              name="name"
              required
              maxlength="120"
              autocomplete="name"
              [(ngModel)]="form.name"
              class="field"
            />
          </label>

          <div class="grid gap-5 md:grid-cols-2">
            <label class="field-row">
              <span class="label">{{ 'form.email' | transloco }}</span>
              <input
                type="email"
                name="email"
                required
                dir="ltr"
                autocomplete="email"
                [(ngModel)]="form.email"
                class="field"
              />
            </label>
            <label class="field-row">
              <span class="label">{{ 'form.phone' | transloco }}</span>
              <input
                type="tel"
                name="phone"
                dir="ltr"
                autocomplete="tel"
                [(ngModel)]="form.phone"
                class="field"
              />
            </label>
          </div>

          <label class="field-row">
            <span class="label">{{ 'contact.subject' | transloco }}</span>
            <input
              name="subject"
              maxlength="160"
              [(ngModel)]="form.subject"
              class="field"
            />
          </label>

          <label class="field-row">
            <span class="label">{{ 'contact.message' | transloco }}</span>
            <textarea
              name="message"
              rows="7"
              required
              maxlength="4000"
              dir="auto"
              [(ngModel)]="form.message"
              class="field"
            ></textarea>
          </label>

          <label class="hidden" aria-hidden="true">
            <span>{{ 'form.trap' | transloco }}</span>
            <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" />
          </label>

          <p class="measure text-sm opacity-70">{{ 'contact.privacy' | transloco }}</p>

          <button type="submit" class="btn btn-primary" [disabled]="busy()">
            <soz-icon name="send" [size]="20" />
            {{ 'contact.submit' | transloco }}
          </button>
        </form>
      }
    </div>
  `,
})
export class ContactPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly toasts = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  protected readonly config = load(() => this.api.config());
  protected readonly kinds = ['CONTACT', 'BUSINESS'];
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected form = {
    kind: 'CONTACT',
    name: '',
    email: '',
    phone: '',
    subject: this.route.snapshot.queryParamMap.get('subject') ?? '',
    message: '',
    website: '',
  };

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('contact.seo.title'),
        description: this.transloco.translate('contact.seo.description'),
        path: '/contact',
      },
      this.language.code(),
    );
  }

  protected submit(): void {
    this.busy.set(true);
    this.problem.set(null);
    this.api.sendContact({ ...this.form }).subscribe({
      next: () => {
        this.busy.set(false);
        this.sent.set(true);
        this.toasts.show(this.transloco.translate('contact.sent'));
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        this.problem.set(ApiError.from(cause).messageKey);
      },
    });
  }
}
