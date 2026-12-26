import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Who renders what: the public site is rendered on the server, so a reader and a search engine get
 * the words at once. What is behind a sign-in belongs to one person, is never cached and renders
 * in the browser (CLAUDE.md §5).
 */
export const serverRoutes: ServerRoute[] = [
  { path: 'en/account/**', renderMode: RenderMode.Client },
  { path: 'en/writer/**', renderMode: RenderMode.Client },
  { path: 'en/admin/**', renderMode: RenderMode.Client },
  { path: 'en/finance/**', renderMode: RenderMode.Client },
  { path: 'en/sign-in', renderMode: RenderMode.Client },
  { path: 'en/register', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];
