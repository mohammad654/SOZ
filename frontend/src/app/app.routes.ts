import { Routes } from '@angular/router';
import { languageGuard, rootLanguageRedirect } from './core/i18n/language.guard';

/**
 * Every address starts with the language: /nl, /ku, /ar, /en. A visitor who comes to / is sent
 * to the language of their browser, or to Dutch (§13, Phase 5).
 */
export const routes: Routes = [
  {
    path: '',
    canActivate: [rootLanguageRedirect],
    children: [],
  },
  {
    path: ':lang',
    canActivate: [languageGuard],
    loadComponent: () => import('./public/public-layout').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: 'account/login',
        loadComponent: () => import('./account/login.page').then((m) => m.LoginPageComponent),
      },
      {
        path: 'account/register',
        loadComponent: () => import('./account/register.page').then((m) => m.RegisterPageComponent),
      },
      {
        path: 'account/verify',
        loadComponent: () => import('./account/verify.page').then((m) => m.VerifyPageComponent),
      },
      {
        path: 'account/forgot',
        loadComponent: () => import('./account/forgot.page').then((m) => m.ForgotPageComponent),
      },
      {
        path: 'account/reset',
        loadComponent: () => import('./account/reset.page').then((m) => m.ResetPageComponent),
      },
      {
        path: '**',
        loadComponent: () => import('./public/not-found.page').then((m) => m.NotFoundPageComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
