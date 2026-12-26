import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

/**
 * Which names this renderer answers to. Caddy passes the public name in X-Forwarded-Host, so the
 * address of the site has to be among them; a request with any other Host is refused, which is
 * what keeps a forged host out of a rendered link.
 */
function allowedHosts(): string[] {
  const hosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  for (const value of [process.env['SOZ_SITE_BASE_URL'], process.env['SOZ_DOMAIN']]) {
    if (!value) {
      continue;
    }
    try {
      hosts.add(new URL(value.includes('://') ? value : `https://${value}`).hostname);
    } catch {
      // Not an address we can read: leave it out rather than trust it.
    }
  }
  return [...hosts];
}

const app = express();
const angularApp = new AngularNodeAppEngine({
  allowedHosts: allowedHosts(),
  // Caddy sets these two itself and overwrites whatever a visitor sent (Caddyfile).
  trustProxyHeaders: ['x-forwarded-host', 'x-forwarded-proto'],
});

app.set('trust proxy', 1);

// Everything with a hash in its name never changes under that name.
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

// Every other address is a page: Angular renders it.
app.use((request, response, next) => {
  angularApp
    .handle(request)
    .then((rendered) => (rendered ? writeResponseToNodeResponse(rendered, response) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = Number(process.env['PORT'] ?? 4000);
  app.listen(port, () => console.log(`Soz renders on port ${port}`));
}

export const reqHandler = createNodeRequestHandler(app);
