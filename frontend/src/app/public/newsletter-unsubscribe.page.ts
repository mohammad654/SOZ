import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { PublicApiService } from '../core/api/public-api.service';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';

/** Leaving the newsletter: one click from the link at the bottom of every campaign (R8.1). */
@Component({
  selector: 'soz-newsletter-unsubscribe-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <div class="shell max-w-xl py-14">
      <h1>{{ 'newsletter.unsubscribe.title' | transloco }}</h1>
      @if (state() === 'busy') {
        <p class="mt-4">{{ 'state.loading' | transloco }}</p>
      } @else if (state() === 'done') {
        <p class="mt-4 measure">{{ 'newsletter.unsubscribe.done' | transloco }}</p>
        @if (email(); as address) {
          <p class="mt-2 text-sm opacity-80" dir="ltr">{{ address }}</p>
        }
        <p class="mt-6 measure text-sm opacity-80">{{ 'newsletter.unsubscribe.again' | transloco }}</p>
        <a
          [routerLink]="['/', language.code()]"
          class="mt-6 inline-flex min-h-[44px] items-center bg-cloth px-5 py-2.5 text-gold"
        >{{ 'newsletter.toHome' | transloco }}</a>
      } @else {
        <p class="mt-4" role="alert">{{ problem() | transloco }}</p>
        <p class="mt-4 measure text-sm opacity-80">
          {{ 'newsletter.unsubscribe.failed' | transloco }}
        </p>
      }
    </div>
  `,
})
export class NewsletterUnsubscribePageComponent {
  protected readonly language = inject(LanguageService);
  private readonly publicApi = inject(PublicApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);

  protected readonly state = signal<'busy' | 'done' | 'failed'>('busy');
  protected readonly email = signal<string | null>(null);
  protected readonly problem = signal('error.auth.token.invalid');

  constructor() {
    inject(SeoService).set(
      {
        title: this.transloco.translate('newsletter.unsubscribe.title'),
        path: '/newsletter/unsubscribe',
        noindex: true,
      },
      this.language.code(),
    );
    void this.unsubscribe();
  }

  private async unsubscribe(): Promise<void> {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.state.set('failed');
      return;
    }
    try {
      const subscription = await firstValueFrom(this.publicApi.unsubscribeNewsletter(token));
      this.email.set(subscription.email);
      this.state.set('done');
    } catch (error: unknown) {
      this.problem.set(ApiError.from(error).messageKey);
      this.state.set('failed');
    }
  }
}
