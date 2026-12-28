// Caddy stands in front of the real site: /api goes to the API, everything else to the renderer.
// This machine has no Docker, so the browser tests of phase `flows` need the same in a few lines:
// one address for the whole application, so the session cookie belongs to one origin.
//
// It listens on 4300 because that is the address SOZ_CORS_ORIGINS allows, and the renderer moves
// to 4302 behind it.
//
//   node go-live/proxy.mjs            4300 -> api 8081, renderer 4302
//   SOZ_SITE_PORT=4400 node …         another port
import http from 'node:http';
import zlib from 'node:zlib';

const port = Number(process.env['SOZ_SITE_PORT'] ?? 4300);
const api = process.env['SOZ_API_TARGET'] ?? 'http://127.0.0.1:8081';
const web = process.env['SOZ_WEB_TARGET'] ?? 'http://127.0.0.1:4302';

const target = (url) =>
  url.startsWith('/api/') || url === '/sitemap.xml' || url === '/robots.txt' ? api : web;

const server = http.createServer((request, response) => {
  const where = new URL(request.url, target(request.url));
  const forward = http.request(
    {
      hostname: where.hostname,
      port: where.port,
      path: request.url,
      method: request.method,
      headers: { ...request.headers, host: where.host },
    },
    (answer) => {
      // Caddy answers with `encode zstd gzip`, so the measurements of phase `speed` would be
      // wrong without it here: a stylesheet of 314 kB travels as some 40.
      const headers = { ...answer.headers };
      const type = String(headers['content-type'] ?? '');
      const worth = /text\/|javascript|json|svg|xml/.test(type) && !headers['content-encoding'];
      const wanted = String(request.headers['accept-encoding'] ?? '').includes('gzip');
      if (worth && wanted) {
        delete headers['content-length'];
        headers['content-encoding'] = 'gzip';
        headers['vary'] = headers['vary'] ? `${headers['vary']}, Accept-Encoding` : 'Accept-Encoding';
        response.writeHead(answer.statusCode ?? 502, headers);
        answer.pipe(zlib.createGzip()).pipe(response);
        return;
      }
      response.writeHead(answer.statusCode ?? 502, headers);
      answer.pipe(response);
    },
  );
  forward.on('error', (error) => {
    response.writeHead(502, { 'content-type': 'text/plain' });
    response.end(`proxy: ${error.message}`);
  });
  request.pipe(forward);
});

server.listen(port, () => console.log(`Soz site proxy on ${port} (api ${api}, web ${web})`));
