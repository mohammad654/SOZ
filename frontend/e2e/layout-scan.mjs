/**
 * Phase `layout` (§5.10): opens every route of COVERAGE.md at 360, 768, 1024 and 1440 wide (and
 * 640 and 1280 where a table or a grid lives) and lets the page itself report what is wrong:
 * sideways scrolling, text that is cut off, two things on top of each other, a picture that did
 * not come, and a touch target under 24 CSS pixels (WCAG 2.5.8).
 *
 * Run from frontend/:  node e2e/layout-scan.mjs > ../go-live/logs/layout-scan.txt
 */
import { chromium } from '@playwright/test';

const SITE = process.env.SOZ_SITE ?? 'http://localhost:4300';
const AUTH = (role) => `e2e/.auth/${role}.json`;

const BOOK = 'deriye-bedengiye';
const AUTHOR = 'rojin-elend';
const POST = 'demo-inhoud';
const PAGE = 'algemene-voorwaarden';
const ADMIN_BOOK = '35a54be9-f3bc-4060-b505-f6bc9bc130d0';
const ADMIN_AUTHOR = 'df97da55-e5c1-446b-86e5-51e9eeff20cd';
const ADMIN_POST = '4f76aa4e-615a-4181-8160-720f41ca100c';
const ADMIN_PAGE = 'b0dfc9aa-e92a-43ef-9c7b-5f80c19d4de5';
const ORDER = 'fb098c2f-68d7-429c-a5a5-43299b15c9bc';
const PROJECT = '61636256-4ac9-40d4-9cd5-91776e5222cd';
const INVOICE = '19858fa7-1c6f-4870-9ebc-f42c0e586ac3';
const ORDER_TOKEN = 'demo-token-order-100001';
const QUOTE_TOKEN = 'demo-token-quote-100003';

/** role: null for a visitor. table: also 640 and 1280. */
const ROUTES = [
  ['/en', null, false],
  ['/en/about', null, false],
  ['/en/books', null, true],
  [`/en/books/${BOOK}`, null, false],
  ['/en/authors', null, true],
  [`/en/authors/${AUTHOR}`, null, false],
  ['/en/store', null, true],
  ['/en/news', null, true],
  [`/en/news/${POST}`, null, false],
  [`/en/pages/${PAGE}`, null, false],
  ['/en/contact', null, false],
  ['/en/publish', null, false],
  ['/en/cart', null, false],
  ['/en/checkout', null, false],
  ['/en/withdrawal', null, false],
  ['/en/newsletter/confirm', null, false],
  ['/en/newsletter/unsubscribe', null, false],
  [`/en/order/${ORDER_TOKEN}`, null, false],
  [`/en/quote/${QUOTE_TOKEN}`, null, false],
  ['/en/account/login', null, false],
  ['/en/account/register', null, false],
  ['/en/account/forgot', null, false],
  ['/en/account/reset', null, false],
  ['/en/account/verify', null, false],
  ['/en/account', 'reader', false],
  ['/en/account/orders', 'reader', true],
  ['/en/account/favourites', 'reader', true],
  ['/en/account/offers', 'reader', true],
  ['/en/account/reviews', 'reader', true],
  ['/en/account/invitations', 'reader', true],
  ['/en/account/profile', 'reader', false],
  ['/en/writer', 'writer', false],
  ['/en/writer/projects', 'writer', true],
  [`/en/writer/projects/${PROJECT}`, 'writer', false],
  ['/en/writer/sales', 'writer', true],
  ['/en/writer/royalties', 'writer', true],
  ['/en/writer/documents', 'writer', true],
  ['/en/writer/notifications', 'writer', true],
  ['/en/admin', 'staff', false],
  ['/en/admin/orders', 'staff', true],
  [`/en/admin/orders/${ORDER}`, 'staff', false],
  ['/en/admin/stock', 'staff', true],
  ['/en/admin/discounts', 'staff', true],
  ['/en/admin/shipping', 'staff', true],
  ['/en/admin/withdrawals', 'staff', true],
  ['/en/admin/books', 'staff', true],
  [`/en/admin/books/${ADMIN_BOOK}`, 'staff', false],
  ['/en/admin/authors', 'staff', true],
  [`/en/admin/authors/${ADMIN_AUTHOR}`, 'staff', false],
  ['/en/admin/genres', 'staff', true],
  ['/en/admin/reviews', 'staff', true],
  ['/en/admin/projects', 'staff', true],
  [`/en/admin/projects/${PROJECT}`, 'staff', false],
  ['/en/admin/manuscripts', 'staff', true],
  ['/en/admin/documents', 'staff', true],
  ['/en/admin/posts', 'staff', true],
  [`/en/admin/posts/${ADMIN_POST}`, 'staff', false],
  ['/en/admin/pages', 'staff', true],
  [`/en/admin/pages/${ADMIN_PAGE}`, 'staff', false],
  ['/en/admin/messages', 'staff', true],
  ['/en/admin/newsletter', 'staff', true],
  ['/en/admin/campaigns', 'staff', true],
  ['/en/admin/campaigns/new', 'staff', false],
  ['/en/admin/mail', 'owner', true],
  ['/en/admin/finance', 'owner', true],
  [`/en/admin/finance/books/${ADMIN_BOOK}`, 'owner', false],
  ['/en/admin/finance/agreements', 'owner', true],
  ['/en/admin/finance/costs', 'owner', true],
  ['/en/admin/finance/sales', 'owner', true],
  ['/en/admin/finance/payouts', 'owner', true],
  ['/en/admin/finance/invoices', 'owner', true],
  [`/en/admin/finance/invoices/${INVOICE}`, 'owner', false],
  ['/en/admin/finance/reports', 'owner', true],
  ['/en/admin/users', 'owner', true],
  ['/en/admin/audit', 'owner', true],
];

const WIDTHS = [360, 768, 1024, 1440];
const TABLE_WIDTHS = [640, 1280];

/** Everything the page can tell about itself, measured in the page. */
const INSPECT = () => {
  const faults = [];

  /** The colour a word really shows: its own, thinned by every block it stands in. */
  const parts = (colour) => {
    const numbers = (colour.match(/[\d.]+/g) ?? []).map(Number);
    // Bootstrap mixes its tints with color-mix, and the browser then answers in
    // "color(srgb 0.96 0.98 0.97)", where each channel runs from 0 to 1 instead of to 255.
    return colour.startsWith('color(')
      ? numbers.map((value, index) => (index < 3 ? value * 255 : value))
      : numbers;
  };
  const relative = ([r, g, b]) => {
    const line = [r, g, b]
      .map((value) => value / 255)
      .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * line[0] + 0.7152 * line[1] + 0.0722 * line[2];
  };
  const over = (front, back, alpha) => front.map((value, index) => value * alpha + back[index] * (1 - alpha));
  const readability = (element) => {
    const style = window.getComputedStyle(element);
    const colour = parts(style.color);
    if (colour.length < 3) {
      return null;
    }
    let alpha = colour.length > 3 ? colour[3] : 1;
    for (let up = element.parentElement; up; up = up.parentElement) {
      alpha *= Number.parseFloat(window.getComputedStyle(up).opacity);
    }
    let behind = [255, 255, 255];
    for (let up = element; up; up = up.parentElement) {
      const paint = parts(window.getComputedStyle(up).backgroundColor);
      if (paint.length >= 3 && (paint.length < 4 || paint[3] > 0.9)) {
        behind = paint.slice(0, 3);
        break;
      }
    }
    const front = over(colour.slice(0, 3), behind, Math.min(alpha, 1));
    const one = relative(front) + 0.05;
    const two = relative(behind) + 0.05;
    return Math.max(one, two) / Math.min(one, two);
  };

  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth + 1) {
    // Which element reaches past the right edge?
    let worst = null;
    let worstRight = doc.clientWidth + 1;
    for (const element of document.body.querySelectorAll('*')) {
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.right > worstRight) {
        worstRight = box.right;
        worst = element;
      }
    }
    const name = worst
      ? `${worst.tagName.toLowerCase()}${worst.className && typeof worst.className === 'string' ? '.' + worst.className.trim().split(/\s+/).slice(0, 3).join('.') : ''}`
      : '?';
    faults.push(`scrolls sideways: ${doc.scrollWidth} > ${doc.clientWidth}, furthest ${name} at ${Math.round(worstRight)}`);
  }

  // What is there for a screen reader only is not a layout fault: it is one pixel on purpose.
  const forEarsOnly = (element) => {
    if (element.closest('.visually-hidden')) {
      return true;
    }
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const clipped = style.clipPath === 'inset(50%)' || style.clip === 'rect(0px, 0px, 0px, 0px)';
    return (clipped && style.position === 'absolute') || (box.width <= 1 && box.height <= 1);
  };

  const seen = new Set();
  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden'
        || element.closest('[aria-hidden="true"]') || forEarsOnly(element)) {
      continue;
    }
    const box = element.getBoundingClientRect();

    // Text cut off: the element clips its own content without saying so.
    const clipsX = element.scrollWidth > element.clientWidth + 2 && element.clientWidth > 0;
    const clipsY = element.scrollHeight > element.clientHeight + 2 && element.clientHeight > 0;
    const hides = (axis) => ['hidden', 'clip'].includes(axis);
    // A line clamp cuts text off on purpose and says so in the style.
    const clamped = style.webkitLineClamp !== 'none' || element.closest('[style*="line-clamp"]');
    // scrollWidth counts a helper that is parked outside the box as well, such as a tooltip or
    // a sign for the ears only. Only what is really standing outside the box is a fault.
    const sticksOut = [...element.children].some((child) => {
      const kid = child.getBoundingClientRect();
      const own = getComputedStyle(child);
      if (own.position === 'absolute' || own.position === 'fixed' || kid.width === 0) {
        return false;
      }
      return kid.bottom > box.bottom + 2 || kid.right > box.right + 2;
    });
    if (!clamped && sticksOut && ((clipsX && hides(style.overflowX)) || (clipsY && hides(style.overflowY)))) {
      const text = (element.textContent ?? '').trim().slice(0, 40);
      if (text && style.textOverflow !== 'ellipsis' && !element.closest('.text-truncate')) {
        const key = `clip:${element.tagName}:${text}`;
        if (!seen.has(key)) {
          seen.add(key);
          faults.push(`text cut off in ${element.tagName.toLowerCase()}: "${text}"`);
        }
      }
    }

    // A picture that did not come.
    if (element.tagName === 'IMG' && element.currentSrc && element.naturalWidth === 0) {
      faults.push(`broken image: ${element.getAttribute('src')}`);
    }

    // A link too pale to read. Opacity multiplies down the tree and a child cannot undo it, so
    // a quiet paragraph takes its link down with it: the green of a link at 0.7 reads 4.09 on
    // white, under the 4.5 WCAG 1.4.3 asks of a word this size.
    if (['a', 'button'].includes(element.tagName.toLowerCase()) && element.textContent.trim()) {
      const ratio = readability(element);
      const style = window.getComputedStyle(element);
      const big =
        Number.parseFloat(style.fontSize) >= 24 ||
        (Number.parseFloat(style.fontSize) >= 18.66 && Number.parseFloat(style.fontWeight) >= 700);
      if (ratio !== null && ratio < (big ? 3 : 4.5)) {
        const key = `pale:${element.textContent.trim().slice(0, 20)}`;
        if (!seen.has(key)) {
          seen.add(key);
          faults.push(`contrast ${ratio.toFixed(2)} on "${element.textContent.trim().slice(0, 30)}"`);
        }
      }
    }

    // Touch target under 24x24 (WCAG 2.5.8), links inside a sentence excepted.
    const tag = element.tagName.toLowerCase();
    const role = element.getAttribute('role');
    // WCAG 2.5.8 leaves a link in running text out; a link that is dressed as a button is in.
    const target =
      ['button', 'select', 'summary'].includes(tag) ||
      (tag === 'input' && element.type !== 'hidden') ||
      role === 'button' ||
      (tag === 'a' && element.classList.contains('btn'));
    // A tick box is as big as the label that carries it: the one around it, or, where the
    // admin writes the label beside the box, the one that points at it. Both do the same work
    // as the box itself, which is the Equivalent exception WCAG 2.5.8 names.
    const label =
      element.closest('label') ??
      (element.id ? document.querySelector(`label[for="${CSS.escape(element.id)}"]`) : null);
    // Either the box itself or its label may be the 24: both do the same work, and a label
    // read out but not printed is 1 by 1, which says nothing about what a finger can hit.
    const reaches = label && label !== element ? [box, label.getBoundingClientRect()] : [box];
    const reach = reaches.reduce((a, b) => (a.width * a.height >= b.width * b.height ? a : b));
    if (target && box.width > 0 && !reaches.some((r) => r.width >= 24 && r.height >= 24)) {
      const name = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 30);
      const key = `small:${tag}:${name}:${Math.round(reach.width)}x${Math.round(reach.height)}`;
      if (!seen.has(key)) {
        seen.add(key);
        faults.push(`target ${Math.round(reach.width)}x${Math.round(reach.height)} on ${tag} "${name}"`);
      }
    }
  }
  return faults;
};

const contexts = new Map();
const browser = await chromium.launch();
let checked = 0;
let withFaults = 0;

for (const [route, role, isTable] of ROUTES) {
  const widths = isTable ? [...WIDTHS, ...TABLE_WIDTHS].sort((a, b) => a - b) : WIDTHS;
  for (const width of widths) {
    const key = `${role ?? 'guest'}:${width}`;
    if (!contexts.has(key)) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        locale: 'en-GB',
        storageState: role ? AUTH(role) : undefined,
        extraHTTPHeaders: { 'X-Forwarded-For': `10.4.${width % 250}.${(checked % 250) + 1}` },
      });
      await context.addInitScript(() => {
        try {
          localStorage.setItem(
            'soz-consent',
            JSON.stringify({ choice: 'refused', at: new Date().toISOString(), version: 'v1' }),
          );
        } catch {
          /* no storage, no choice */
        }
      });
      contexts.set(key, context);
    }
    const page = await contexts.get(key).newPage();
    let faults = [];
    try {
      await page.goto(SITE + route, { waitUntil: 'networkidle', timeout: 20_000 });
      await page.waitForTimeout(250);
      faults = await page.evaluate(INSPECT);
    } catch (cause) {
      faults = [`did not open: ${String(cause).split('\n')[0]}`];
    }
    checked += 1;
    if (faults.length > 0) {
      withFaults += 1;
      console.log(`\n## ${route} @ ${width}${role ? ` (${role})` : ''}`);
      for (const fault of faults) {
        console.log(`   - ${fault}`);
      }
    }
    await page.close();
  }
}

for (const context of contexts.values()) {
  await context.close();
}
await browser.close();
console.log(`\n--- ${checked} page/width pairs looked at, ${withFaults} with something to report`);
