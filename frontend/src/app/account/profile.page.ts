import { ChangeDetectionStrategy, Component, DOCUMENT, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiError } from '../core/api/api-error';
import { AccountApiService } from '../core/api/account-api.service';
import { Profile } from '../core/api/account.models';
import { COUNTRIES } from '../core/countries';
import { LANGUAGES } from '../core/i18n/languages';
import { formatDate } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { SessionService } from '../core/session.service';
import { ToastService } from '../ui/toast.service';
import { ErrorStateComponent, LoadingComponent } from '../ui/states';

/**
 * Profile, mail choices, password, and the two things the law gives every reader: a copy of their
 * data and the right to have it removed (§13).
 */
@Component({
  selector: 'soz-account-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, LoadingComponent, ErrorStateComponent],
  template: `
    <h1>{{ 'account.nav.profile' | transloco }}</h1>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as profile) {
      <p class="mt-3 text-sm opacity-70">
        {{ 'account.profile.email' | transloco }}:
        <span dir="ltr">{{ profile.email }}</span>
        @if (profile.memberSince) {
          · {{ 'account.profile.memberSince' | transloco: { date: date(profile.memberSince) } }}
        }
      </p>

      <section class="mt-10">
        <h2>{{ 'account.profile.details' | transloco }}</h2>
        <form class="mt-4 flex max-w-xl flex-col gap-5" (ngSubmit)="saveProfile()">
          @if (profileProblem()) {
            <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
              {{ profileProblem() | transloco }}
            </p>
          }
          <div class="grid gap-5 md:grid-cols-2">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'form.firstName' | transloco }}</span>
              <input
                name="firstName"
                autocomplete="given-name"
                [(ngModel)]="form.firstName"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'form.lastName' | transloco }}</span>
              <input
                name="lastName"
                autocomplete="family-name"
                [(ngModel)]="form.lastName"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
          </div>

          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'checkout.address' | transloco }}</span>
            <input
              name="addressLine1"
              autocomplete="street-address"
              [(ngModel)]="form.addressLine1"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>

          <div class="grid gap-5 md:grid-cols-[1fr_2fr]">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'checkout.postalCode' | transloco }}</span>
              <input
                name="postalCode"
                dir="ltr"
                autocomplete="postal-code"
                [(ngModel)]="form.postalCode"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'checkout.city' | transloco }}</span>
              <input
                name="city"
                autocomplete="address-level2"
                [(ngModel)]="form.city"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              />
            </label>
          </div>

          <div class="grid gap-5 md:grid-cols-2">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-medium">{{ 'cart.country' | transloco }}</span>
              <select
                name="country"
                [(ngModel)]="form.country"
                class="min-h-[44px] w-full border border-line px-3 py-2"
              >
                <option value="">{{ 'form.optional' | transloco }}</option>
                @for (option of countries; track option.code) {
                  <option [value]="option.code">{{ 'country.' + option.code | transloco }}</option>
                }
              </select>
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
            <span class="text-sm font-medium">{{ 'account.profile.language' | transloco }}</span>
            <select
              name="locale"
              [(ngModel)]="form.locale"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            >
              @for (option of languages; track option.code) {
                <option [value]="option.code">{{ 'language.' + option.code | transloco }}</option>
              }
            </select>
          </label>

          <button type="submit" class="min-h-[48px] self-start bg-cloth px-6 py-3 text-gold">
            {{ 'action.save' | transloco }}
          </button>
        </form>
      </section>

      <section class="mt-14">
        <h2>{{ 'account.profile.mail' | transloco }}</h2>
        <p class="mt-2 measure opacity-85">{{ 'account.profile.mail.intro' | transloco }}</p>
        <form class="mt-4 flex max-w-xl flex-col gap-4" (ngSubmit)="saveMail()">
          @for (choice of mailKeys; track choice) {
            <label class="flex items-start gap-3">
              <input
                type="checkbox"
                class="mt-1 size-5"
                [name]="choice"
                [(ngModel)]="mail[choice]"
              />
              <span>{{ 'account.profile.mail.' + choice | transloco }}</span>
            </label>
          }
          <label class="flex items-start gap-3 border-t border-line pt-4">
            <input
              type="checkbox"
              class="mt-1 size-5"
              name="marketingConsent"
              [(ngModel)]="mail.marketingConsent"
            />
            <span>{{ 'account.profile.mail.consent' | transloco }}</span>
          </label>
          <button type="submit" class="min-h-[48px] self-start border-2 border-ink px-6 py-3">
            {{ 'action.save' | transloco }}
          </button>
        </form>
      </section>

      <section class="mt-14">
        <h2>{{ 'account.profile.password' | transloco }}</h2>
        <form class="mt-4 flex max-w-xl flex-col gap-5" (ngSubmit)="changePassword()">
          @if (passwordProblem()) {
            <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
              {{ passwordProblem() | transloco }}
            </p>
          }
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'account.profile.currentPassword' | transloco }}</span>
            <input
              type="password"
              name="currentPassword"
              autocomplete="current-password"
              [(ngModel)]="passwords.current"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'auth.reset.newPassword' | transloco }}</span>
            <input
              type="password"
              name="newPassword"
              autocomplete="new-password"
              [(ngModel)]="passwords.next"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>
          <p class="text-sm opacity-70">{{ 'auth.password.rule' | transloco }}</p>
          <button type="submit" class="min-h-[48px] self-start border-2 border-ink px-6 py-3">
            {{ 'account.profile.changePassword' | transloco }}
          </button>
        </form>
      </section>

      <section class="mt-14">
        <h2>{{ 'account.profile.data' | transloco }}</h2>
        <p class="mt-2 measure opacity-85">{{ 'account.profile.export.text' | transloco }}</p>
        <button type="button" class="mt-4 min-h-[48px] border-2 border-ink px-6 py-3" (click)="exportData()">
          {{ 'account.profile.export' | transloco }}
        </button>
      </section>

      <section class="mt-14 border-t-2 border-ink pt-6">
        <h2>{{ 'account.profile.delete' | transloco }}</h2>
        <p class="mt-2 measure opacity-85">{{ 'account.profile.delete.text' | transloco }}</p>
        <form class="mt-4 flex max-w-xl flex-col gap-4" (ngSubmit)="deleteAccount()">
          @if (deleteProblem()) {
            <p class="border border-ink px-3 py-2 text-sm font-medium" role="alert">
              {{ deleteProblem() | transloco }}
            </p>
          }
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium">{{ 'account.profile.deletePassword' | transloco }}</span>
            <input
              type="password"
              name="deletePassword"
              autocomplete="current-password"
              [(ngModel)]="deletePassword"
              class="min-h-[44px] w-full border border-line px-3 py-2"
            />
          </label>
          <label class="flex items-start gap-3">
            <input type="checkbox" class="mt-1 size-5" name="sure" [(ngModel)]="sure" />
            <span>{{ 'account.profile.deleteConfirm' | transloco }}</span>
          </label>
          <button
            type="submit"
            class="min-h-[48px] self-start border-2 border-ink px-6 py-3"
            [disabled]="!sure || busy()"
          >
            {{ 'account.profile.deleteButton' | transloco }}
          </button>
        </form>
      </section>
    }
  `,
})
export class AccountProfilePageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AccountApiService);
  private readonly session = inject(SessionService);
  private readonly toasts = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  protected readonly countries = COUNTRIES;
  protected readonly languages = LANGUAGES;
  protected readonly mailKeys = ['wantsBooks', 'wantsEvents', 'wantsOffers'] as const;

  protected readonly busy = signal(false);
  protected readonly profileProblem = signal<string | null>(null);
  protected readonly passwordProblem = signal<string | null>(null);
  protected readonly deleteProblem = signal<string | null>(null);

  protected form = {
    firstName: '',
    lastName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    postalCode: '',
    city: '',
    country: '',
    locale: this.language.code(),
  };

  protected mail = {
    wantsBooks: true,
    wantsEvents: true,
    wantsOffers: false,
    marketingConsent: false,
  };

  protected passwords = { current: '', next: '' };
  protected deletePassword = '';
  protected sure = false;

  protected readonly result = load(() => this.api.profile());
  private filled = false;

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('account.nav.profile'),
        path: '/account/profile',
        noindex: true,
      },
      this.language.code(),
    );
    // The form starts from what the server knows, so nothing is quietly overwritten with a blank.
    effect(() => {
      const profile = this.result.data();
      if (profile && !this.filled) {
        this.filled = true;
        this.apply(profile);
      }
    });
  }

  private apply(profile: Profile): void {
    this.form = {
      firstName: profile.firstName ?? '',
      lastName: profile.lastName ?? '',
      phone: profile.phone ?? '',
      addressLine1: profile.addressLine1 ?? '',
      addressLine2: profile.addressLine2 ?? '',
      postalCode: profile.postalCode ?? '',
      city: profile.city ?? '',
      country: profile.country ?? '',
      locale: profile.locale,
    };
    this.mail = {
      wantsBooks: profile.mail.wantsBooks,
      wantsEvents: profile.mail.wantsEvents,
      wantsOffers: profile.mail.wantsOffers,
      marketingConsent: profile.mail.marketingConsent,
    };
  }

  protected saveProfile(): void {
    this.profileProblem.set(null);
    this.api.saveProfile({ ...this.form }).subscribe({
      next: (profile) => {
        this.apply(profile);
        this.toasts.show(this.transloco.translate('account.profile.saved'));
      },
      error: (cause: unknown) => this.profileProblem.set(ApiError.from(cause).messageKey),
    });
  }

  protected saveMail(): void {
    this.api.saveMailChoices({ ...this.mail }).subscribe({
      next: () => this.toasts.show(this.transloco.translate('account.profile.saved')),
      error: (cause: unknown) =>
        this.toasts.show(this.transloco.translate(ApiError.from(cause).messageKey), 'problem'),
    });
  }

  protected changePassword(): void {
    this.passwordProblem.set(null);
    this.api.changePassword(this.passwords.current, this.passwords.next).subscribe({
      next: () => {
        this.passwords = { current: '', next: '' };
        this.toasts.show(this.transloco.translate('account.profile.passwordChanged'));
      },
      error: (cause: unknown) => this.passwordProblem.set(ApiError.from(cause).messageKey),
    });
  }

  /** The file comes from the server; the browser only hands it to the visitor. */
  protected exportData(): void {
    this.api.exportData().subscribe({
      next: (blob) => {
        const view = this.document.defaultView;
        if (!view) {
          return;
        }
        const url = view.URL.createObjectURL(blob);
        const link = this.document.createElement('a');
        link.href = url;
        link.download = 'soz-account.json';
        link.click();
        view.URL.revokeObjectURL(url);
      },
      error: () => this.toasts.show(this.transloco.translate('state.error.title'), 'problem'),
    });
  }

  protected deleteAccount(): void {
    this.deleteProblem.set(null);
    this.busy.set(true);
    this.api.deleteAccount(this.deletePassword).subscribe({
      next: async () => {
        this.busy.set(false);
        this.session.clear();
        await this.router.navigate(['/', this.language.code()]);
        this.toasts.show(this.transloco.translate('account.profile.deleted'));
      },
      error: (cause: unknown) => {
        this.busy.set(false);
        this.deleteProblem.set(ApiError.from(cause).messageKey);
      },
    });
  }

  protected date(value: string | null): string {
    return formatDate(value, this.language.locale());
  }
}
