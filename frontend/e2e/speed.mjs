/**
 * The numbers of phase 11, measured on the built site with server rendering, through the same
 * proxy a visitor meets. A telephone: Pixel 5, four times slower processor, a slow 4G line.
 * Each page is loaded cold (a fresh context, no cache) three times and the middle run counts.
 */
import { chromium, devices } from '@playwright/test';

const SITE = process.env.SOZ_SITE ?? 'http://localhost:4300';
const PAGES = [
  ['home', '/en', null],
  ['books', '/en/books', null],
  ['book', '/en/books/deriye-bedengiye', null],
  ['admin orders', '/en/admin/orders', 'staff'],
];
const RUNS = 3;
// Slow 4G by default, the line the targets are written for; SOZ_LINE=4g measures a better one.
const LINE =
  process.env.SOZ_LINE === '4g'
    ? { latency: 40, down: (4 * 1024 * 1024) / 8, up: (1024 * 1024) / 8, cpu: 4 }
    : { latency: 150, down: (1.6 * 1024 * 1024) / 8, up: (750 * 1024) / 8, cpu: 4 };

const MEASURE = () =>
  new Promise((done) => {
    const out = { lcp: 0, cls: 0, blocking: 0, longTasks: 0 };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) out.lcp = entry.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) out.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        out.longTasks += 1;
        out.blocking += Math.max(0, entry.duration - 50);
      }
    }).observe({ type: 'longtask', buffered: true });
    const finish = () => {
      const nav = performance.getEntriesByType('navigation')[0];
      out.ttfb = nav ? nav.responseStart : 0;
      out.loaded = nav ? nav.domContentLoadedEventEnd : 0;
      const paint = performance.getEntriesByName('first-contentful-paint')[0];
      out.fcp = paint ? paint.startTime : 0;
      done(out);
    };
    // A slow telephone paints late, so the window has to outlast the page: four seconds of
    // quiet after everything has arrived, and ten seconds at the most.
    const after = () => setTimeout(finish, 4000);
    if (document.readyState === 'complete') {
      after();
    } else {
      window.addEventListener('load', after, { once: true });
    }
    setTimeout(finish, 14000);
  });

const middle = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

const browser = await chromium.launch();
console.log('| page | LCP | CLS | blocking | FCP | TTFB | JS | all |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [name, route, role] of PAGES) {
  const runs = [];
  for (let run = 0; run < RUNS; run += 1) {
    const context = await browser.newContext({
      ...devices['Pixel 5'],
      ...(role ? { storageState: `e2e/.auth/${role}.json` } : {}),
      baseURL: SITE,
    });
    await context.addInitScript(() => {
      try {
        window.localStorage.setItem(
          'soz-consent',
          JSON.stringify({ choice: 'refused', at: new Date().toISOString(), version: 'v1' }),
        );
      } catch {
        // nothing to answer
      }
    });
    const page = await context.newPage();
    const weight = { js: 0, all: 0 };
    page.on('response', async (response) => {
      try {
        const length = Number(response.headers()['content-length'] ?? 0);
        const size = length > 0 ? length : (await response.body().catch(() => Buffer.alloc(0))).length;
        weight.all += size;
        if (/\.m?js(\?|$)/.test(new URL(response.url()).pathname)) weight.js += size;
      } catch {
        // a response that went away
      }
    });
    const session = await context.newCDPSession(page);
    await session.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: LINE.latency,
      downloadThroughput: LINE.down,
      uploadThroughput: LINE.up,
    });
    await session.send('Emulation.setCPUThrottlingRate', { rate: LINE.cpu });
    await page.goto(route, { waitUntil: 'commit' });
    const seen = await page.evaluate(MEASURE);
    runs.push({ ...seen, ...weight });
    await context.close();
  }
  const pick = (key) => middle(runs.map((run) => run[key]));
  const kb = (bytes) => `${Math.round(bytes / 1024)} kB`;
  console.log(
    `| ${name} | ${Math.round(pick('lcp'))} ms | ${pick('cls').toFixed(3)} | ${Math.round(pick('blocking'))} ms |` +
      ` ${Math.round(pick('fcp'))} ms | ${Math.round(pick('ttfb'))} ms | ${kb(pick('js'))} | ${kb(pick('all'))} |`,
  );
}
await browser.close();
