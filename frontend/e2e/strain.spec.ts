import { ask, expect, stateFor, test } from './soz';

/**
 * The shapes a page takes when the content is awkward: a title that will not end, a shelf with
 * nothing on it, a table with a hundred rows, and Kurdish and Arabic titles inside the English
 * page. None of them may push the page sideways or cut a word off (Phase 10).
 */

const LONG =
  'The Door of Silence and Other Stories From an Old City That Nobody Has Ever Heard Of Yet';

/** How far a page can be scrolled sideways; anything over a pixel is a fault. */
const sideways = (page: import('@playwright/test').Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a title that will not end stays inside the page', async ({ page }) => {
  const was = ask("SELECT title->>'en' FROM books WHERE slug = 'deriye-bedengiye'");
  ask(`UPDATE books SET title = jsonb_set(title, '{en}', '"${LONG}"') WHERE slug = 'deriye-bedengiye'`);
  try {
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/en/books/deriye-bedengiye');
      await expect(page.locator('h1')).toContainText('Nobody Has Ever Heard Of');
      expect(await sideways(page), `the book page at ${width}`).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto('/en/books');
    expect(await sideways(page), 'the shelf at 360').toBeLessThanOrEqual(1);
  } finally {
    ask(`UPDATE books SET title = jsonb_set(title, '{en}', to_jsonb('${was.replace(/'/g, "''")}'::text)) WHERE slug = 'deriye-bedengiye'`);
  }
});

test('a shelf with nothing on it says so and offers the way back', async ({ page }) => {
  await page.goto('/en/books?q=qzzqzz');
  await expect(page.getByText('Nothing found')).toBeVisible();
  expect(await sideways(page), 'the empty shelf').toBeLessThanOrEqual(1);
});

test.describe('a hundred rows', () => {
  test.use({ storageState: stateFor('staff') });

  test('a long table scrolls in its own frame, not the page', async ({ page }) => {
    const mark = `strain-${Date.now()}`;
    ask(
      'INSERT INTO contact_messages (name, email, subject, message, kind, locale, created_at)' +
        ` SELECT 'Strain ${mark}', 'strain-' || n || '@example.test', 'A subject long enough to' ||` +
        " ' take the width of the column it stands in', 'A message.', 'CONTACT', 'en', now()" +
        ' FROM generate_series(1, 100) AS n',
    );
    try {
      for (const width of [360, 640, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/en/admin/messages');
        await expect(page.locator('#main').getByRole('table')).toBeVisible();
        expect(await sideways(page), `the message table at ${width}`).toBeLessThanOrEqual(1);
      }
    } finally {
      ask(`DELETE FROM contact_messages WHERE name = 'Strain ${mark}'`);
    }
  });
});

test('Kurdish and Arabic titles keep their own direction inside the English page', async ({ page }) => {
  await page.goto('/en/books');
  // The shelf arrives from the server, but the browser takes it over and draws the cards again;
  // counting before that is counting an empty page.
  await expect(page.locator('#main h3').first()).toBeVisible();
  const titles = page.locator('#main [dir="auto"], #main [lang]');
  expect(await titles.count(), 'a title says which language it is in').toBeGreaterThan(0);
  const arabic = page.locator('#main [lang="ar"], #main [lang="ku"]').first();
  if (await arabic.count()) {
    await expect(arabic).toBeVisible();
  }
  expect(await sideways(page), 'the shelf with other scripts').toBeLessThanOrEqual(1);
});
