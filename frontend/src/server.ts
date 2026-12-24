import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The Node server that renders the public pages. In production Caddy stands in front of it and
 * handles HTTPS, compression and the security headers.
 */
const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.disable('x-powered-by');

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
    setHeaders: (response, path) => {
      // The translation files change with every text correction, so they are not cached for a year.
      if (path.includes('/i18n/')) {
        response.setHeader('Cache-Control', 'public, max-age=300');
      }
    },
  }),
);

app.use((request, response, next) => {
  angularApp
    .handle(request)
    .then(async (result) => {
      if (!result) {
        next();
        return;
      }
      await writeResponseToNodeResponse(await withRealStatus(result), response);
    })
    .catch(next);
});

/**
 * A rendered page that tells the visitor the book or the page does not exist writes
 * `<meta name="soz-http-status" content="404">`. Without this the server would answer 200 and a
 * search engine would keep the address in its index (Phase 14).
 */
async function withRealStatus(result: Response): Promise<Response> {
  const type = result.headers.get('content-type') ?? '';
  if (result.status !== 200 || !type.includes('text/html')) {
    return result;
  }
  const html = await result.text();
  const match = /<meta[^>]+name="soz-http-status"[^>]+content="(\d{3})"/.exec(html);
  const status = match ? Number(match[1]) : 200;
  return new Response(html, { status, headers: result.headers });
}

if (isMainModule(import.meta.url)) {
  const port = Number(process.env['PORT'] ?? 4000);
  app.listen(port, () => {
    console.log(`Soz SSR server listening on port ${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
