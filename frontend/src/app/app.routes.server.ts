import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Who renders what: the public site is rendered on the server, so a reader and a search engine get
 * the words at once. What is behind a sign-in belongs to one person, is never cached and renders
 * in the browser (CLAUDE.md §5). Sign in and register join this list in step 4, when their routes
 * exist: a server route must name a route the router really has.
 */
export const serverRoutes: ServerRoute[] = [
  { path: 'en/account/**', renderMode: RenderMode.Client },
  { path: 'en/writer/**', renderMode: RenderMode.Client },
  { path: 'en/admin/**', renderMode: RenderMode.Client },
  { path: 'en/finance/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];
