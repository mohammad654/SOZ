/**
 * The admin orders page is the model (Phase 10). Every other admin list is measured against it:
 * the table, the head cell, the quiet button, the card corner and the status label. What comes
 * out is a list of the places where a screen does its own thing.
 */
import { chromium } from '@playwright/test';

const SITE = process.env.SOZ_SITE ?? 'http://localhost:4300';
const PAGES = [
  ['/en/admin/orders', 'staff'],
  ['/en/admin/books', 'staff'],
  ['/en/admin/authors', 'staff'],
  ['/en/admin/posts', 'staff'],
  ['/en/admin/pages', 'staff'],
  ['/en/admin/discounts', 'staff'],
  ['/en/admin/messages', 'staff'],
  ['/en/admin/projects', 'staff'],
  ['/en/admin/finance/invoices', 'owner'],
  ['/en/admin/finance/costs', 'owner'],
  ['/en/admin/users', 'owner'],
  ['/en/admin/audit', 'owner'],
];

const MEASURE = () => {
  const of = (element, names) =>
    element === null
      ? null
      : Object.fromEntries(names.map((name) => [name, window.getComputedStyle(element)[name]]));
  const table = document.querySelector('#main table');
  const head = document.querySelector('#main table th');
  // A date or a code wears the smaller size on the orders page too, so what is compared is the
  // size most of the cells have, not the one the first cell happens to carry.
  const tally = new Map();
  for (const td of document.querySelectorAll('#main table td')) {
    const size = window.getComputedStyle(td).fontSize;
    tally.set(size, (tally.get(size) ?? 0) + 1);
  }
  const usual = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const card = document.querySelector('#main .card, #main .sheet');
  const label = document.querySelector('#main .status-label, #main [class*="status"]');
  return {
    table: of(table, ['fontSize', 'borderCollapse']),
    head: of(head, ['padding', 'fontSize', 'fontWeight', 'textAlign', 'textTransform']),
    cell: usual === null ? null : { fontSize: usual },
    card: of(card, ['borderRadius', 'padding']),
    label: of(label, ['borderRadius', 'fontSize', 'padding', 'fontWeight']),
    head1: of(document.querySelector('#main h1'), ['fontSize', 'fontWeight', 'fontFamily']),
    button: of(document.querySelector('#main .btn-sm, #main .btn'), ['minBlockSize', 'borderRadius', 'fontSize']),
  };
};

const browser = await chromium.launch();
const contexts = new Map();
const seen = new Map();
for (const [route, role] of PAGES) {
  if (!contexts.has(role)) {
    contexts.set(role, await browser.newContext({ storageState: `e2e/.auth/${role}.json`, baseURL: SITE, viewport: { width: 1440, height: 1000 } }));
  }
  const page = await contexts.get(role).newPage();
  await page.goto(route);
  await page.waitForLoadState('networkidle');
  seen.set(route, await page.evaluate(MEASURE));
  await page.close();
}
await browser.close();

const model = seen.get('/en/admin/orders');
for (const [route, found] of seen) {
  if (route === '/en/admin/orders') continue;
  const lines = [];
  for (const part of Object.keys(model)) {
    if (model[part] === null || found[part] === null) {
      if (model[part] !== found[part]) lines.push(`${part}: ${found[part] === null ? 'not on this page' : 'only on this page'}`);
      continue;
    }
    for (const name of Object.keys(model[part])) {
      if (model[part][name] !== found[part][name]) {
        lines.push(`${part}.${name}: ${found[part][name]} (orders: ${model[part][name]})`);
      }
    }
  }
  console.log(`## ${route}`);
  console.log(lines.length === 0 ? '   - the same as the orders page' : lines.map((line) => `   - ${line}`).join('\n'));
}
