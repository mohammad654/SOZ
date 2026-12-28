import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { PublicApiService } from '../core/api/public-api.service';
import { ToastService } from './toast.service';

/**
 * Signing up for the newsletter. It lives in one place and is used wherever the site asks for it,
 * so the honeypot, the consent box and the wording can never drift apart (R8.1).
 */
@Component({
  selector: 'soz-newsletter-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe],
  host: { class: 'd-block' },
  template: `
    <form class="d-flex flex-column gap-3" (ngSubmit)="subscribe()">
      <div
        class="d-flex flex-column gap-3 flex-sm-row"
        [class.newsletter-group]="onBand()"
        [class.gap-sm-0]="onBand()"
      >
        <div class="field-row grow">
          <label class="visually-hidden" [attr.for]="id">{{ 'form.email' | transloco }}</label>
          <input
            [id]="id"
            type="email"
            name="email"
            required
            autocomplete="email"
            [attr.placeholder]="'form.email' | transloco"
            [(ngModel)]="email"
            class="form-control"
          />
        </div>
        <!-- A field a person never sees: it catches most spam without a CAPTCHA. -->
        <input
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
          aria-hidden="true"
          [(ngModel)]="website"
          class="d-none"
        />
        <button
          type="submit"
          class="btn btn-primary flex-shrink-0"
          [disabled]="busy()"
        >
          {{ 'footer.newsletter.submit' | transloco }}
        </button>
      </div>
      <label class="d-flex align-items-start gap-2 fs-sm">
        <input type="checkbox" name="consent" class="mt-1 size-4" [(ngModel)]="consent" />
        <span>{{ 'footer.newsletter.consent' | transloco }}</span>
      </label>
    </form>
  `,
})
export class NewsletterFormComponent {
  /** On a cloth band the field and the button become one bordered piece, as the home page shows. */
  readonly onBand = input(false);

  private readonly publicApi = inject(PublicApiService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  protected readonly id = 'soz-newsletter-email';
  protected email = '';
  protected website = '';
  protected consent = false;
  protected readonly busy = signal(false);

  protected subscribe(): void {
    // A second press while the first is still on its way would send the same thing twice;
    // the button is already disabled, but a double click beats the screen to it.
    if (this.busy()) {
      return;
    }
    if (!this.email || !this.consent) {
      this.toasts.show(this.transloco.translate('footer.newsletter.needConsent'), 'problem');
      return;
    }
    this.busy.set(true);
    this.publicApi
      .subscribeNewsletter({
        email: this.email,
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
          this.toasts.show(this.transloco.translate(ApiError.from(error).messageKey), 'problem');
          this.busy.set(false);
        },
      });
  }
}
