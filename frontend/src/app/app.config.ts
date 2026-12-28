import {
  provideHttpClient,
  withFetch,
  withInterceptors,
  withXsrfConfiguration,
} from '@angular/common/http';
import {
  ApplicationConfig,
  DOCUMENT,
  REQUEST,
  inject,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { TRANSLOCO_CONFIG, provideTransloco, translocoConfig } from '@jsverse/transloco';
import { routes } from './app.routes';
import { apiOriginInterceptor } from './core/api/api-origin';
import { HttpTranslocoLoader } from './core/i18n/transloco-loader';
import { DEFAULT_LANGUAGE, FALLBACK_LANGUAGE, LANGUAGE_CODES } from './core/i18n/languages';

/** The settings of the words, in one place: the providers below hand them over twice. */
const translocoSettings = {
  availableLangs: [...LANGUAGE_CODES],
  defaultLang: DEFAULT_LANGUAGE,
  fallbackLang: FALLBACK_LANGUAGE,
  reRenderOnLangChange: true,
  missingHandler: { useFallbackTranslation: true, logMissingKey: false },
  prodMode: true,
};

/**
 * The language the address asks for, read before the router has resolved anything. The shell —
 * the band, the menu, the footer — is drawn before the route is active, so without this the
 * first paint of an English page is Dutch and the Dutch file is loaded and carried along with it.
 */
function languageInAddress(): string {
  const request = inject(REQUEST, { optional: true });
  const path = request
    ? new URL(request.url).pathname
    : (inject(DOCUMENT).location?.pathname ?? '');
  const asked = path.split('/')[1];
  return LANGUAGE_CODES.includes(asked) ? asked : DEFAULT_LANGUAGE;
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideHttpClient(
      withFetch(),
      withInterceptors([apiOriginInterceptor]),
      // Spring Security writes XSRF-TOKEN; Angular sends it back in X-XSRF-TOKEN.
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
    ),
    provideClientHydration(withEventReplay()),
    provideTransloco({ config: translocoSettings, loader: HttpTranslocoLoader }),
    // After provideTransloco, so this is the configuration that is used: the same settings, with
    // the language of the address as the one to start in.
    {
      provide: TRANSLOCO_CONFIG,
      useFactory: () => translocoConfig({ ...translocoSettings, defaultLang: languageInAddress() }),
    },
  ],
};
