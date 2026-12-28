import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The Node server that renders the public pages. In production Caddy stands in front of it and
 * handles HTTPS, compression and the headers that are the same for every answer. The content
 * security policy is written here instead, because only the renderer knows the one-time number
 * that Angular stamps on the scripts and styles it writes itself.
 */
const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine({
  // Angular refuses a request whose Host it does not know, so a forged host cannot make the
  // renderer fetch from somewhere else. localhost is in the list for the container health check
  // and for local work; the real name comes from SOZ_SITE_BASE_URL.
  allowedHosts: allowedHosts(),
  // Caddy sets both of these itself and overwrites whatever a visitor sent, so they can be
  // trusted. Nothing else about the request is taken from a header.
  trustProxyHeaders: ['x-forwarded-host', 'x-forwarded-proto'],
});

/** The names this renderer answers for. */
function allowedHosts(): string[] {
  const hosts = ['localhost:*', '127.0.0.1:*'];
  const base = process.env['SOZ_SITE_BASE_URL'];
  if (base && URL.canParse(base)) {
    hosts.push(new URL(base).host, `${new URL(base).hostname}:*`);
  }
  return hosts;
}

app.disable('x-powered-by');

/**
 * The headers that are the same for every answer. Caddy sets these too, and overwrites them, but
 * the renderer does not depend on one proxy being in front of it: reached directly, every answer
 * still carries them. HSTS is Caddy's alone, because only Caddy knows the answer went over HTTPS.
 */
app.use((_request, response, next) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  response.setHeader(
    'Permissions-Policy',
    'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
  );
  next();
});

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

// Nothing under /api belongs to this server. Caddy sends those to the API; one that arrives here
// anyway must not be rendered as a page, because the rendered page would ask the API again and the
// renderer would keep answering itself.
app.use('/api', (_request, response) => {
  response.status(404).json({ code: 'not.found', fieldErrors: [] });
});

app.use((request, response, next) => {
  const nonce = randomBytes(16).toString('base64');
  angularApp
    .handle(request, { nonce })
    .then(async (result) => {
      if (!result) {
        next();
        return;
      }
      await writeResponseToNodeResponse(await finishPage(result, nonce), response);
    })
    .catch(next);
});

/**
 * Two things happen to a rendered page before it leaves.
 *
 * A page that tells the visitor the book or the page does not exist writes
 * `<meta name="soz-http-status" content="404">`. Without this the server would answer 200 and a
 * search engine would keep the address in its index (Phase 14).
 *
 * And the page gets its content security policy, with the number of this one answer. Nothing
 * inline runs unless Angular itself wrote it, so an injected script never executes.
 */
async function finishPage(result: Response, nonce: string): Promise<Response> {
  const type = result.headers.get('content-type') ?? '';
  if (!type.includes('text/html')) {
    return result;
  }
  const html = withNonceOnCriticalStyle(
    withNonceOnAppRoot(withNonceOnDispatchScript(await result.text(), nonce), nonce),
    nonce,
  );
  const match = /<meta[^>]+name="soz-http-status"[^>]+content="(\d{3})"/.exec(html);
  const status = match && result.status === 200 ? Number(match[1]) : result.status;
  const headers = new Headers(result.headers);
  headers.set('Content-Security-Policy', policy(nonce));
  headers.set('Cache-Control', 'no-store');
  return new Response(html, { status, headers });
}

/**
 * The small script that remembers a click made before the page was ready is put in the page by the
 * build, so Angular cannot stamp this answer's number on it the way it does with everything else it
 * writes. It gets the number here, after rendering. Nothing a visitor sent passes through this.
 */
function withNonceOnDispatchScript(html: string, nonce: string): string {
  return html.replace(
    /<script(?=[^>]*\bid="ng-event-dispatch-contract")(?![^>]*\bnonce=)/,
    () => `<script nonce="${nonce}"`,
  );
}

/**
 * The build lifts the few rules the first screenful needs into the page itself and lets the whole
 * sheet come after, which is what makes a telephone paint before the stylesheet has arrived. Two
 * pieces of that are written by the build and carry no number of their own: the lifted rules, and
 * the one line that hands the whole sheet from `media="print"` to the screen once it is there.
 * Both get this answer's number here, exactly like the dispatch script above. Without the second
 * one the sheet never reaches the screen and a page stands in its first-screenful clothes.
 *
 * The line is found by what it says, not by its shape, so nothing else is ever stamped: Angular
 * writes a number on everything it makes itself, and no text from the database becomes a tag.
 */
function withNonceOnCriticalStyle(html: string, nonce: string): string {
  return html
    .replace(/<style>/g, () => `<style nonce="${nonce}">`)
    .replace(
      /<script>(?=[^<]*data-beasties-media)/,
      () => `<script nonce="${nonce}">`,
    );
}

/**
 * Angular writes the styles of a component the first time that component is used. On a page the
 * server rendered, Angular stamps this answer's number on them itself; a component that first
 * appears after the page is in the browser - the account, writer and admin screens - is written by
 * the copy of Angular in the browser, which only learns the number from this attribute. Without it
 * the browser refuses those styles and the screen is drawn without them (Phase 22).
 */
function withNonceOnAppRoot(html: string, nonce: string): string {
  return html.replace(
    /<soz-root(?![^>]*\bngCspNonce=)/,
    () => `<soz-root ngCspNonce="${nonce}"`,
  );
}

/** Google is named because Analytics is loaded, and only after the visitor says yes (D-16). */
function policy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://www.googletagmanager.com`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

if (isMainModule(import.meta.url)) {
  const port = Number(process.env['PORT'] ?? 4000);
  app.listen(port, () => {
    console.log(`Soz SSR server listening on port ${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
