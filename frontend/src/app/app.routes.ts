import { Routes } from '@angular/router';

/**
 * Every address starts with the language, as the backend and the hosting expect: `/en/books`.
 * The pages themselves arrive step by step (INSTRUCTIONS.md §5); each one is loaded only when it
 * is asked for.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: '/en' },
  {
    path: 'en',
    loadComponent: () => import('./layout/public-frame').then((m) => m.PublicFrameComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/home/home-page').then((m) => m.HomePageComponent),
      },
      {
        path: '**',
        loadComponent: () => import('./layout/not-found').then((m) => m.NotFoundComponent),
      },
    ],
  },
  { path: '**', redirectTo: '/en' },
];
