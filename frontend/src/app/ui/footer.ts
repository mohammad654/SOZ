import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiService } from '../core/api/api.service';
import { ApiError } from '../core/api/api-error';
import { LanguageService } from '../core/i18n/language.service';
import { ToastService } from './toast.service';
import { LogoComponent } from './logo';

/**
 * The footer: how to reach Soz, the legal pages, the newsletter and the withdrawal button
 * every Dutch web shop must offer since June 2026 (D-10).
 */
@Component({
  selector: 'soz-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FormsModule, TranslocoPipe, LogoComponent],
  template: `
    <footer class="on-cloth mt-20 no-print">
      <div class="shell grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-4">
        <div class="flex flex-col gap-4">
          <soz-logo [height]="64" [withSubtitle]="true" />
          <p class="text-sm opacity-90 measure">{{ 'footer.tagline' | transloco }}</p>
        </div>

        <div>
          <h2 class="mb-3 text-lg">{{ 'footer.contact' | transloco }}</h2>
          <ul class="flex flex-col gap-2 text-sm">
            <li><a href="mailto:info@sozpublishing.nl" class="underline">info&#64;sozpublishing.nl</a></li>
            <li>
              <a href="tel:+31618255346" class="underline ltr-number">+31 6 18255346</a>
            </li>
            <li>
              <a href="https://wa.me/31618255346" rel="noopener noreferrer" target="_blank" class="underline">
                {{ 'footer.whatsapp' | transloco }}
              </a>
            </li>
            <li>
              <a
                href="https://www.facebook.com/share/1K9tsdnD3W/"
                rel="noopener noreferrer"
                target="_blank"
                class="underline"
              >Facebook</a>
            </li>
            <li>
              <a
                href="https://www.instagram.com/sozpublishing"
                rel="noopener noreferrer"
                target="_blank"
                class="underline"
              >Instagram</a>
            </li>
          </ul>
        </div>

        <div>
          <h2 class="mb-3 text-lg">{{ 'footer.legal' | transloco }}</h2>
          <ul class="flex flex-col gap-2 text-sm">
            @for (page of legalPages; track page) {
              <li>
                <a [routerLink]="['/', language.code(), 'pages', page]" class="underline">
                  {{ 'page.' + page | transloco }}
                </a>
              </li>
            }
            <li>
              <a [routerLink]="['/', language.code(), 'withdrawal']" class="underline">
                {{ 'footer.withdrawal' | transloco }}
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 class="mb-3 text-lg">{{ 'footer.newsletter' | transloco }}</h2>
          <p class="mb-3 text-sm opacity-90">{{ 'footer.newsletter.intro' | transloco }}</p>
          <form class="flex flex-col gap-3" (ngSubmit)="subscribe()">
            <label class="text-sm" for="soz-footer-newsletter">
              {{ 'form.email' | transloco }}
            </label>
            <input
              id="soz-footer-newsletter"
              type="email"
              name="email"
              required
              autocomplete="email"
              [(ngModel)]="email"
              class="min-h-[44px] w-full border border-current bg-transparent px-3 py-2"
            />
            <!-- A field a person never sees: it catches most spam without a CAPTCHA. -->
            <input
              type="text"
              name="website"
              tabindex="-1"
              autocomplete="off"
              aria-hidden="true"
              [(ngModel)]="website"
              class="hidden"
            />
            <label class="flex items-start gap-2 text-sm">
              <input type="checkbox" name="consent" [(ngModel)]="consent" class="mt-1" />
              <span>{{ 'footer.newsletter.consent' | transloco }}</span>
            </label>
            <button
              type="submit"
              class="min-h-[44px] border border-current px-4 py-2"
              [disabled]="busy()"
            >
              {{ 'footer.newsletter.submit' | transloco }}
            </button>
          </form>
        </div>
      </div>

      <div class="shell rule-top flex flex-wrap items-center justify-between gap-3 py-5 text-sm">
        <p>{{ 'footer.rights' | transloco }}</p>
        <p>{{ 'footer.company' | transloco }}</p>
      </div>
    </footer>
  `,
  styles: [
    `
      .rule-top {
        border-top: 1px solid currentColor;
        opacity: 0.95;
      }
    `,
  ],
})
export class FooterComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(ApiService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  protected readonly legalPages = [
    'algemene-voorwaarden',
    'privacyverklaring',
    'cookiebeleid',
    'retour-en-verzending',
    'betalen-en-leveren',
    'bedrijfsgegevens',
  ];

  protected email = '';
  protected website = '';
  protected consent = false;
  protected readonly busy = signal(false);

  protected subscribe(): void {
    if (!this.email || !this.consent) {
      this.toasts.show(this.transloco.translate('footer.newsletter.needConsent'), 'problem');
      return;
    }
    this.busy.set(true);
    this.api
      .post('/public/newsletter', {
        email: this.email,
        language: this.language.code(),
        wantsBooks: true,
        wantsEvents: true,
        wantsOffers: false,
        consent: this.consent,
        website: this.website,
      })
      .subscribe({
        next: () => {
          this.toasts.show(this.transloco.translate('footer.newsletter.sent'));
          this.email = '';
          this.consent = false;
          this.busy.set(false);
        },
        error: (error: unknown) => {
          const problem = ApiError.from(error);
          this.toasts.show(this.transloco.translate(problem.messageKey), 'problem');
          this.busy.set(false);
        },
      });
  }
}
