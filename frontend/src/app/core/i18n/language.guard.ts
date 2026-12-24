import { REQUEST, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { LanguageService } from './language.service';
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, preferredLanguage } from './languages';

/**
 * Every address starts with a language. This guard refuses an unknown one and makes the whole
 * application work in the chosen one, before anything is rendered.
 */
export const languageGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  const language = inject(LanguageService);
  const code = route.paramMap.get('lang');

  if (!code || !LANGUAGE_CODES.includes(code)) {
    return router.createUrlTree(['/', DEFAULT_LANGUAGE]);
  }
  language.use(code);
  return true;
};

/**
 * Someone who comes to / goes to the language of their browser, or to Dutch. On the server the
 * Accept-Language header decides, so the first HTML is already in the right language.
 */
export const rootLanguageRedirect: CanActivateFn = () => {
  const router = inject(Router);
  const request = inject(REQUEST, { optional: true });

  const header = request?.headers?.get('accept-language') ?? '';
  const fromBrowser =
    typeof navigator !== 'undefined' && navigator.languages?.length
      ? [...navigator.languages]
      : [];
  const accepted = header
    ? header.split(',').map((part) => part.split(';')[0].trim())
    : fromBrowser;

  return router.createUrlTree(['/', preferredLanguage(accepted)]);
};
