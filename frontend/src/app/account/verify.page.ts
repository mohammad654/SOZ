import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { ApiService } from '../core/api/api.service';
import { LanguageService } from '../core/i18n/language.service';
import { SeoService } from '../core/seo.service';

/** The page the link in the confirmation mail opens. */
@Component({
  selector: 'soz-verify-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <div class="shell max-w-xl py-14">
      <h1>{{ 'auth.verify.title' | transloco }}</h1>
      @if (state() === 'busy') {
        <p class="mt-4">{{ 'state.loading' | transloco }}</p>
      } @else if (state() === 'done') {
        <p class="mt-4">{{ 'auth.verify.done' | transloco }}</p>
        <a
          [routerLink]="['/', language.code(), 'account', 'login']"
          class="mt-6 inline-flex min-h-[44px] items-center bg-cloth px-5 py-2.5 text-gold"
        >{{ 'auth.signin.submit' | transloco }}</a>
      } @else {
        <p class="mt-4" role="alert">{{ problem() | transloco }}</p>
        <a [routerLink]="['/', language.code(), 'account', 'register']" class="mt-6 inline-block underline">
          {{ 'auth.register.link' | transloco }}
        </a>
      }
    </div>
  `,
})
export class VerifyPageComponent {
  protected readonly language = inject(LanguageService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly transloco = inject(TranslocoService);

  protected readonly state = signal<'busy' | 'done' | 'failed'>('busy');
  protected readonly problem = signal('error.auth.token.invalid');

  constructor() {
    inject(SeoService).set(
      { title: this.transloco.translate('auth.verify.title'), path: '/account/verify', noindex: true },
      this.language.code(),
    );
    void this.verify();
  }

  private async verify(): Promise<void> {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.state.set('failed');
      return;
    }
    try {
      await firstValueFrom(this.api.post('/auth/verify', { token }));
      this.state.set('done');
    } catch (error: unknown) {
      this.problem.set(ApiError.from(error).messageKey);
      this.state.set('failed');
    }
  }
}
