import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm, NgModel } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { PublicApiService } from '../core/api/public-api.service';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { IconComponent } from '../ui/icon';
import { SocialLinksComponent } from '../ui/social';
import { ToastService } from '../ui/toast.service';
import { PageHeadComponent } from '../ui/page-head';

/** Contact (R4.7). Readers and businesses use the same form; the kind is a choice, not a guess. */
@Component({
  selector: 'soz-contact-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoPipe,
    IconComponent,
    SocialLinksComponent,
    PageHeadComponent,
  ],
  template: `
    <soz-page-head
      [image]="'contact-header'"
      [heading]="'contact.title' | transloco"
      [eager]="true"
    />

    <!-- ---------------------------------------------------------- what we can do for you -->
    <div class="shell section">
      <div class="text-center">
        <p class="eyebrow text-cloth-text">{{ 'contact.title' | transloco }}</p>
        <h2 class="mt-3">{{ 'contact.ask.title' | transloco }}</h2>
        <p class="measure mx-auto mt-4 opacity-85">{{ 'contact.intro' | transloco }}</p>
      </div>

      @if (config.data(); as site) {
        <ul class="mt-12 d-grid gap-6 grid-sm-2 grid-lg-4">
          @if (site.contact.phone) {
            <li class="reach grow panel h-100 p-6 text-center">
              <span class="promise-tile" aria-hidden="true">
                <soz-icon [name]="'phone'" [size]="24" />
              </span>
              <p class="eyebrow mt-5">{{ 'contact.phone' | transloco }}</p>
              <p class="mt-2 fw-semibold">
                <a [href]="'tel:' + site.contact.phone" class="link d-inline" dir="ltr">
                  {{ site.contact.phone }}
                </a>
              </p>
              <span class="d-block mx-auto mt-4 w-8 border-top border-line"></span>
              <p class="mt-4 fs-sm opacity-70">{{ 'contact.phone.note' | transloco }}</p>
            </li>
          }

          <li class="reach grow panel h-100 p-6 text-center">
            <span class="promise-tile" aria-hidden="true">
              <soz-icon [name]="'mail'" [size]="24" />
            </span>
            <p class="eyebrow mt-5">{{ 'contact.email' | transloco }}</p>
            <p class="mt-2 fw-semibold text-break">
              <a [href]="'mailto:' + site.contact.email" class="link d-inline" dir="ltr">
                {{ site.contact.email }}
              </a>
            </p>
            <span class="d-block mx-auto mt-4 w-8 border-top border-line"></span>
            <p class="mt-4 fs-sm opacity-70">{{ 'contact.email.note' | transloco }}</p>
          </li>

          @if (site.contact.whatsapp) {
            <li class="reach grow panel h-100 p-6 text-center">
              <span class="promise-tile" aria-hidden="true">
                <soz-icon [name]="'send'" [size]="24" />
              </span>
              <p class="eyebrow mt-5">{{ 'contact.whatsapp' | transloco }}</p>
              <p class="mt-2 fw-semibold">
                <a [href]="site.contact.whatsapp" class="link d-inline" rel="noopener" target="_blank">
                  {{ 'contact.whatsapp.open' | transloco }}
                </a>
              </p>
              <span class="d-block mx-auto mt-4 w-8 border-top border-line"></span>
              <p class="mt-4 fs-sm opacity-70">{{ 'contact.whatsapp.note' | transloco }}</p>
            </li>
          }

          <li class="reach grow panel h-100 p-6 text-center">
            <span class="promise-tile" aria-hidden="true">
              <soz-icon [name]="'clock'" [size]="24" />
            </span>
            <p class="eyebrow mt-5">{{ 'contact.answer' | transloco }}</p>
            <p class="mt-2 fw-semibold">{{ 'contact.answer.value' | transloco }}</p>
            <span class="d-block mx-auto mt-4 w-8 border-top border-line"></span>
            <p class="mt-4 fs-sm opacity-70">{{ 'contact.answerTime' | transloco }}</p>
          </li>
        </ul>
      }
    </div>

    <!-- ---------------------------------------------------------- the message itself -->
    <div class="shell section pt-0 d-grid gap-12 grid-lg-2-1">
      <div>
        @if (sent()) {
          <p class="d-flex align-items-start gap-3 border-2 border-ink p-6" role="status">
            <soz-icon [name]="'check'" [size]="20" />
            <span>{{ 'contact.sent' | transloco }}</span>
          </p>
        } @else {
          <form
            #contactForm="ngForm"
            novalidate
            class="d-flex flex-column gap-5"
            (ngSubmit)="submit(contactForm)"
          >
            @if (problem()) {
              <p class="d-flex align-items-start gap-2 border border-ink px-3 py-2 fs-sm fw-medium" role="alert">
                <soz-icon [name]="'error'" [size]="16" />
                <span>{{ problem() | transloco }}</span>
              </p>
            }

            <div class="d-grid gap-5 grid-md-2">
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
            </div>

            <div class="d-grid gap-5 grid-md-2">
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
              <label class="field-row">
                <span class="form-label">{{ 'contact.kind' | transloco }}</span>
                <select name="kind" class="form-select" [(ngModel)]="form.kind">
                  @for (kind of kinds; track kind) {
                    <option [value]="kind">{{ 'contact.kind.' + kind | transloco }}</option>
                  }
                </select>
              </label>
            </div>

            <label class="field-row">
              <span class="form-label">{{ 'contact.subject' | transloco }}</span>
              <input
                name="subject"
                maxlength="160"
                [(ngModel)]="form.subject"
                class="form-control"
              />
            </label>

            <label class="field-row">
              <span class="form-label">{{ 'contact.message' | transloco }}</span>
              <textarea
                #message="ngModel"
                name="message"
                rows="7"
                required
                maxlength="4000"
                dir="auto"
                [(ngModel)]="form.message"
                class="form-control"
                [class.is-invalid]="shows(message)"
                [attr.aria-invalid]="shows(message) || null"
              ></textarea>
              @if (shows(message)) {
                <p class="invalid-feedback d-block mb-0">{{ 'contact.error.message' | transloco }}</p>
              }
            </label>

            <label class="d-none" aria-hidden="true">
              <span>{{ 'form.trap' | transloco }}</span>
              <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" />
            </label>

            <p class="measure fs-sm opacity-70">{{ 'contact.privacy' | transloco }}</p>

            <button type="submit" class="btn btn-primary align-self-start" [disabled]="busy()">
              <soz-icon [name]="'send'" [size]="20" />
              {{ 'contact.submit' | transloco }}
            </button>
          </form>
        }
      </div>

      <!-- What a message turns into, beside the form, so nobody has to guess. -->
      <aside class="panel p-8">
        <h3 class="fs-xl">{{ 'contact.next.title' | transloco }}</h3>
        <ol class="steps mt-5">
          @for (step of steps; track step) {
            <li>{{ 'contact.next.' + step | transloco }}</li>
          }
        </ol>

        <div class="manuscript on-cloth mt-8 p-6">
          <p class="fw-semibold">{{ 'contact.manuscript.title' | transloco }}</p>
          <p class="mt-2 fs-sm">{{ 'contact.manuscript.text' | transloco }}</p>
          <a [routerLink]="['/', language.code(), 'publish']" class="link mt-4 fs-sm">
            {{ 'contact.manuscript.cta' | transloco }}
            <soz-icon [name]="'arrow-right'" [size]="16" />
          </a>
        </div>

        @if (config.data()) {
          <soz-social-links class="mt-8 d-block" />
        }
      </aside>
    </div>
  `,
  styles: [
    `
      /* The card that points a manuscript on its way, and the button that sends the message:
         both wear the rounded corner of something one presses. */
      .manuscript {
        border-radius: var(--radius-sheet);
      }

      /* The mark of a way to reach the house stands on the cloth itself, in paper white: the
         dark twin of the cloth carries white in every language, so one rule serves them all. */
      .reach .promise-tile {
        background: var(--cloth-text);
        color: var(--paper);
      }

      /* Under the pointer the card grows with the house hover, lifts off the paper and draws a
         line along its top edge. The line is there at rest as well, in nothing, so the card does
         not move a pixel when it appears. */
      .reach {
        border-block-start: 2px solid transparent;
        /* The house hover is written once in _motion.scss; this rule stands closer to the
           element, so it has to carry the growth along with what it adds itself. */
        transition:
          background-color 200ms ease,
          border-color 200ms ease,
          box-shadow var(--grow-ms) ease-out,
          transform var(--grow-ms) ease-out;
      }

      .reach:hover {
        border-block-start-color: var(--cloth-text);
        background: var(--paper);
        box-shadow: var(--shadow-lift);
      }

      /* What happens to a message, counted, so the three steps read as an order and not a list. */
      .steps {
        list-style: decimal;
        padding-inline-start: 1.25rem;
      }

      .steps li + li {
        margin-block-start: 0.75rem;
      }
    `,
  ],
})
export class ContactPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  private readonly api = inject(PublicApiService);
  private readonly toasts = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  protected readonly config = load(() => this.api.config());
  protected readonly kinds = ['CONTACT', 'BUSINESS'];
  /** What happens to a message once it is sent, in the order it happens. */
  protected readonly steps = ['read', 'answer', 'manuscript'];
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  /** Once the button has been pressed, every field says what is wrong with it, not only the
      ones that were touched. */
  protected readonly submitted = signal(false);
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
    if (form.invalid === true) {
      return;
    }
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
