import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AccountApiService } from '../core/api/account-api.service';
import { formatDateTime } from '../core/i18n/format';
import { LanguageService } from '../core/i18n/language.service';
import { load } from '../core/load';
import { SeoService } from '../core/seo.service';
import { EmptyStateComponent, ErrorStateComponent, LoadingComponent } from '../ui/states';

/** Invitations: the presentations and evenings that are still to come (R6.2). */
@Component({
  selector: 'soz-account-invitations-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    TranslocoPipe,
    LoadingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
  ],
  template: `
    <h1>{{ 'account.nav.invitations' | transloco }}</h1>
    <p class="mt-3 measure opacity-85">{{ 'account.invitations.intro' | transloco }}</p>

    @if (result.loading()) {
      <soz-loading [label]="'state.loading' | transloco" />
    } @else if (result.error()) {
      <soz-error-state
        [title]="'state.error.title' | transloco"
        [description]="'state.error.description' | transloco"
        [retryLabel]="'action.retry' | transloco"
        (retry)="result.reload()"
      />
    } @else if (result.data(); as events) {
      @if (events.length === 0) {
        <soz-empty-state
          class="mt-8 block"
          [title]="'account.invitations.empty.title' | transloco"
          [description]="'account.invitations.empty.description' | transloco"
        />
      } @else {
        <ul class="mt-8 flex flex-col gap-6">
          @for (event of events; track event.slug) {
            <li class="border-b border-line pb-6">
              <p class="text-sm opacity-70">
                {{ dateTime(event.eventAt) }}
                @if (event.place) {
                  · {{ event.place }}
                }
                · {{ 'news.type.' + event.type | transloco }}
              </p>
              <h2 class="mt-1 text-xl" [attr.lang]="event.titleLanguage" dir="auto">
                <a
                  [routerLink]="['/', language.code(), 'news', event.slug]"
                  class="underline-offset-4 hover:underline"
                >{{ event.title }}</a>
              </h2>
              <p class="mt-1 measure opacity-85" dir="auto">{{ event.intro }}</p>
            </li>
          }
        </ul>
      }
    }
  `,
})
export class AccountInvitationsPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(AccountApiService);
  private readonly transloco = inject(TranslocoService);

  protected readonly result = load(() => this.api.invitations());

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('account.nav.invitations'),
        path: '/account/invitations',
        noindex: true,
      },
      this.language.code(),
    );
  }

  protected dateTime(value: string | null): string {
    return formatDateTime(value, this.language.locale());
  }
}
