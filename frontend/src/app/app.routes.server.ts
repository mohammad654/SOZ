import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Public pages are rendered on the server, so Google and a visitor without JavaScript see a
 * complete page. Account, portal and admin are rendered in the browser: they are personal and
 * are never cached or indexed.
 */
export const serverRoutes: ServerRoute[] = [
  { path: ':lang/account/**', renderMode: RenderMode.Client },
  { path: ':lang/writer/**', renderMode: RenderMode.Client },
  { path: ':lang/admin/**', renderMode: RenderMode.Client },
  { path: ':lang/checkout', renderMode: RenderMode.Client },
  { path: ':lang/cart', renderMode: RenderMode.Client },
  { path: ':lang/quote/**', renderMode: RenderMode.Client },
  { path: ':lang/order/**', renderMode: RenderMode.Client },
  { path: ':lang/test-payment/**', renderMode: RenderMode.Client },
  // A one-use link is opened by the browser, so the token is never spent by the server.
  { path: ':lang/newsletter/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];
