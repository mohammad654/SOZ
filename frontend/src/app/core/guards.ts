import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { LanguageService } from './i18n/language.service';
import { SessionService } from './session.service';

/**
 * Guards are for comfort only: they keep a visitor from opening a screen that would be empty.
 * The server decides who may see what, on every single request (§11).
 */
export const signedInGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const language = inject(LanguageService);
  const me = await session.ensureLoaded();
  return me.signedIn || signInUrl(router, language.code(), state.url);
};

export const writerGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const language = inject(LanguageService);
  const me = await session.ensureLoaded();
  if (!me.signedIn) {
    return signInUrl(router, language.code(), state.url);
  }
  return me.role === 'WRITER' || router.createUrlTree([language.code(), 'account']);
};

export const staffGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const language = inject(LanguageService);
  const me = await session.ensureLoaded();
  if (!me.signedIn) {
    return signInUrl(router, language.code(), state.url);
  }
  return me.role === 'STAFF' || me.role === 'OWNER' || router.createUrlTree([language.code()]);
};

export const ownerGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const language = inject(LanguageService);
  const me = await session.ensureLoaded();
  if (!me.signedIn) {
    return signInUrl(router, language.code(), state.url);
  }
  return me.role === 'OWNER' || router.createUrlTree([language.code(), 'admin']);
};

function signInUrl(router: Router, language: string, returnTo: string): UrlTree {
  return router.createUrlTree([language, 'account', 'login'], { queryParams: { returnTo } });
}
