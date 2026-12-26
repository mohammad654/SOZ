import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AnalyticsService } from './core/analytics.service';
import { LanguageService } from './core/i18n/language.service';
import { CookieChoiceComponent } from './ui/cookie-choice';
import { ToastsComponent } from './ui/toast';

/** The application shell: a skip link, the page, the toasts and the cookie question. */
@Component({
  selector: 'soz-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, TranslocoPipe, ToastsComponent, CookieChoiceComponent],
  template: `
    <a class="skip-link" href="#main">{{ 'nav.skip' | transloco }}</a>
    <router-outlet />
    <soz-toasts [closeLabel]="'action.close' | transloco" />
    <soz-cookie-choice
      [title]="'cookie.title' | transloco"
      [description]="'cookie.description' | transloco"
      [acceptLabel]="'cookie.accept' | transloco"
      [refuseLabel]="'cookie.refuse' | transloco"
      [policyLabel]="'page.cookiebeleid' | transloco"
      [policyLink]="['/', language.code(), 'pages', 'cookiebeleid']"
    />
  `,
})
export class AppComponent {
  protected readonly language = inject(LanguageService);

  constructor() {
    // Nothing is loaded here; the service waits for the cookie answer (D-16).
    inject(AnalyticsService).watchConsent();
  }
}
