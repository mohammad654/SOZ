import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Page, expect, test as base } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');
export const AUTH = join(HERE, '.auth');

/** The four demo accounts; the passwords are the demo ones, never a real secret (§2.2). */
export const PEOPLE = {
  reader: { email: 'lezer@demo.sozpublishing.nl', password: 'demo-reader-2026' },
  writer: { email: 'schrijver@demo.sozpublishing.nl', password: 'demo-writer-2026' },
  staff: { email: 'redactie@demo.sozpublishing.nl', password: 'demo-staff-2026' },
  owner: { email: 'eigenaar@demo.sozpublishing.nl', password: 'demo-owner-2026' },
} as const;

export type Role = keyof typeof PEOPLE;

export const stateFor = (role: Role): string => join(AUTH, `${role}.json`);

/** Noise a browser makes that says nothing about the application itself. */
const IGNORED = [
  /favicon/i,
  /Download the Angular DevTools/i,
  /\[WebSocket\]/i,
];

/**
 * Every test comes from its own address. The API counts sign-ins and forms per address (ten
 * sign-ins in fifteen minutes, five forms an hour), and a whole run from one address would spend
 * that on the sign-ins alone. The API believes the header only because the test runs on the
 * machine itself (§11); nothing is weakened for anybody else.
 */
let lastAddress = 0;

export function freshAddress(): string {
  lastAddress += 1;
  const run = Math.floor(Math.random() * 250) + 1;
  return `10.${run}.${Math.floor(lastAddress / 250) + 1}.${(lastAddress % 250) + 1}`;
}

/**
 * Every test gets a page that is watched: a message in the console marked error, a page error, or
 * a request that failed or answered 5xx, fails the test at the end (§5.9). A 4xx that the test
 * asked for on purpose is allowed through `page.allow(...)`.
 */
export const test = base.extend<{ problems: string[] }>({
  context: async ({ context }, use) => {
    await context.setExtraHTTPHeaders({ 'X-Forwarded-For': freshAddress() });
    // The cookie bar stands at the foot of the page and covers whatever is there, so every
    // test starts from a visitor who has already answered it. Nothing is measured either way:
    // the answer is "refuse", which is also what a saved sign-in carries.
    await context.addInitScript(() => {
      try {
        window.localStorage.setItem(
          'soz-consent',
          JSON.stringify({ choice: 'refused', at: new Date().toISOString(), version: 'v1' }),
        );
      } catch {
        // A page without storage needs no choice.
      }
    });
    await use(context);
  },
  problems: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !IGNORED.some((noise) => noise.test(message.text()))) {
        problems.push(`console: ${message.text()}`);
      }
    });
    page.on('pageerror', (error) => problems.push(`page: ${error.message}`));
    page.on('requestfailed', (request) => {
      const failure = request.failure()?.errorText ?? '';
      if (!IGNORED.some((noise) => noise.test(request.url())) && !failure.includes('ERR_ABORTED')) {
        problems.push(`request: ${request.method()} ${request.url()} ${failure}`);
      }
    });
    page.on('response', (response) => {
      if (response.status() >= 500) {
        problems.push(`server: ${response.status()} ${response.url()}`);
      }
    });
    await use(problems);
    expect(problems, 'the page said nothing went wrong').toEqual([]);
  },
});

export { expect } from '@playwright/test';

/** Signs in through the form, the way a person does. */
export async function signIn(page: Page, role: Role): Promise<void> {
  const who = PEOPLE[role];
  await page.goto('/en/account/login');
  // The fields are named the way the form names them: a label can be shared with the little
  // button that shows the password.
  await page.locator('input[name="email"]').fill(who.email);
  await page.locator('input[name="password"]').fill(who.password);
  // The band carries a "Sign in" and a search of its own, so the button inside the page is the
  // one that is pressed.
  await page.locator('#main').getByRole('button', { name: 'Sign in' }).click();
  // Not merely "an address under /en/account": that is where the login form itself lives, so a
  // refused sign-in would look like a sign-in. The screen behind the form is what counts.
  await page.waitForURL(/\/en\/(account|writer|admin)(?!\/login)(\/|$)/, { timeout: 20_000 });
  const session = await page.context().cookies();
  expect(session.map((cookie) => cookie.name), `${role} really has a session`)
    .toContain('SOZSESSION');
}

/** The database the browser works against, read from the two env files, never printed. */
function databaseSettings(): { user: string; database: string; psql: string; host: string; port: string } {
  const read = (file: string): Record<string, string> => {
    const values: Record<string, string> = {};
    if (!existsSync(file)) {
      return values;
    }
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (match) {
        values[match[1]] = match[2];
      }
    }
    return values;
  };
  const env = { ...read(join(ROOT, '.env')), ...read(join(ROOT, '.env.golive')) };
  const url = env['SOZ_DB_URL'] ?? '';
  const parsed = /jdbc:postgresql:\/\/[^:/]+:(\d+)\/(\w+)/.exec(url);
  return {
    user: env['SOZ_DB_USERNAME'] ?? 'soz',
    database: parsed?.[2] ?? 'soz_test',
    port: parsed?.[1] ?? '55432',
    host: join(ROOT, '.localdb'),
    psql: join(ROOT, '.localdb', 'root', 'usr', 'lib', 'postgresql', '16', 'bin', 'psql'),
  };
}

/** One answer from the test database. Mail is switched off, so a mail is read from its table. */
export function ask(sql: string): string {
  const db = databaseSettings();
  const answer = execFileSync(db.psql, ['-U', db.user, '-d', db.database, '-At', '-c', sql], {
    env: { ...process.env, PGHOST: db.host, PGPORT: db.port },
    encoding: 'utf8',
  }).trim();
  // A changing statement adds its own tag, such as "UPDATE 1", under what it gave back.
  return answer.replace(/\n?(?:INSERT|UPDATE|DELETE|SELECT) \d+( \d+)?$/, '').trim();
}

/** The newest mail to an address, as it stands in the outbox. */
export function lastMailTo(address: string): string {
  return ask(
    `SELECT body_text FROM mail_outbox WHERE to_address = '${address.replace(/'/g, "''")}'` +
      ' ORDER BY id DESC LIMIT 1',
  );
}

/** The first address in a mail that starts with the site, such as a confirm or reset link. */
export function linkIn(mail: string): string {
  const match = /https?:\/\/[^\s<>"]+/.exec(mail);
  expect(match, `a link in the mail:\n${mail}`).not.toBeNull();
  return match![0];
}
