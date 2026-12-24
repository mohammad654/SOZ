import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { PublicApiService } from '../core/api/public-api.service';
import { NewsletterSubscription } from '../core/api/public.models';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';

/** The page the link in the newsletter confirmation mail opens (R8.1). */
@Component({
  selector: 'soz-newsletter-confirm-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <div class="shell max-w-xl py-14">
      <h1>{{ 'newsletter.confirm.title' | transloco }}</h1>
      @if (state() === 'busy') {
        <p class="mt-4">{{ 'state.loading' | transloco }}</p>
      } @else if (subscription(); as subscription) {
        <p class="mt-4 measure">{{ 'newsletter.confirm.done' | transloco }}</p>
        <p class="mt-2 text-sm opacity-80" dir="ltr">{{ subscription.email }}</p>
        <h2 class="mt-8 text-lg">{{ 'newsletter.interests' | transloco }}</h2>
        <ul class="mt-2 flex flex-col gap-1 text-sm">
          @if (subscription.wantsBooks) {
            <li>{{ 'interest.BOOKS' | transloco }}</li>
          }
          @if (subscription.wantsEvents) {
            <li>{{ 'interest.EVENTS' | transloco }}</li>
          }
          @if (subscription.wantsOffers) {
            <li>{{ 'interest.OFFERS' | transloco }}</li>
          }
        </ul>
        <p class="mt-6 measure text-sm opacity-80">{{ 'newsletter.leaveAnyTime' | transloco }}</p>
        <a
          [routerLink]="['/', language.code()]"
          class="mt-6 inline-flex min-h-[44px] items-center bg-cloth px-5 py-2.5 text-gold"
        >{{ 'newsletter.toHome' | transloco }}</a>
      } @else {
        <p class="mt-4" role="alert">{{ problem() | transloco }}</p>
        <p class="mt-4 measure text-sm opacity-80">{{ 'newsletter.confirm.failed' | transloco }}</p>
      }
    </div>
  `,
})
export class NewsletterConfirmPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly publicApi = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);

  protected readonly state = signal<'busy' | 'done' | 'failed'>('busy');
  protected readonly subscription = signal<NewsletterSubscription | null>(null);
  protected readonly problem = signal('error.auth.token.invalid');

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('newsletter.confirm.title'),
        path: '/newsletter/confirm',
        noindex: true,
      },
      this.language.code(),
    );
    void this.confirm();
  }

  private async confirm(): Promise<void> {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.state.set('failed');
      return;
    }
    try {
      this.subscription.set(await firstValueFrom(this.publicApi.confirmNewsletter(token)));
      this.state.set('done');
    } catch (error: unknown) {
      this.problem.set(ApiError.from(error).messageKey);
      this.state.set('failed');
    }
  }
}
