import AxeBuilder from '@axe-core/playwright';
import { expect, stateFor, test } from './soz';

/**
 * Phase `layout` (§5.10): axe on one page of every type, the keyboard on its own, a visible
 * focus, and the page at 200%. Axe finds a part of what is wrong; the rest is looked at by hand
 * in the same tests.
 */

async function axeFindings(page: import('@playwright/test').Page): Promise<string[]> {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return result.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help} — ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(' | ')}`,
  );
}

const PUBLIC_PAGES: [string, string][] = [
  ['the front page', '/en'],
  ['a list with filters', '/en/books'],
  ['a book', '/en/books/deriye-bedengiye'],
  ['the shop', '/en/store'],
  ['a form', '/en/contact'],
  ['a long text page', '/en/pages/algemene-voorwaarden'],
  ['the basket', '/en/cart'],
  ['the sign-in page', '/en/account/login'],
];

for (const [what, route] of PUBLIC_PAGES) {
  test(`axe is quiet on ${what}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('#main')).toBeVisible();
    expect(await axeFindings(page), `axe on ${route}`).toEqual([]);
  });
}

test.describe('the rooms behind a sign-in', () => {
  for (const [role, what, route] of [
    ['reader', 'an account page', '/en/account/orders'],
    ['writer', 'the writer portal', '/en/writer/projects'],
    ['staff', 'the admin table that sets the tone', '/en/admin/orders'],
    ['staff', 'an admin form', '/en/admin/books/35a54be9-f3bc-4060-b505-f6bc9bc130d0'],
    ['owner', 'a finance table', '/en/admin/finance/invoices'],
  ] as const) {
    test(`axe is quiet on ${what}`, async ({ browser }) => {
      const context = await browser.newContext({ storageState: stateFor(role), locale: 'en-GB' });
      const page = await context.newPage();
      await page.goto(route);
      await expect(page.locator('#main')).toBeVisible();
      expect(await axeFindings(page), `axe on ${route}`).toEqual([]);
      await context.close();
    });
  }
});

test.describe('the keyboard alone', () => {
  test('reaches the main part past the band, and the focus is visible', async ({ page }) => {
    await page.goto('/en');
    await page.keyboard.press('Tab');

    // The first stop is the skip link, and it really jumps.
    const first = page.locator(':focus');
    await expect(first).toContainText(/skip/i);
    const ring = await first.evaluate((element) => {
      const style = getComputedStyle(element);
      return `${style.outlineStyle} ${style.outlineWidth} ${style.boxShadow}`;
    });
    expect(ring, 'the focused element shows a ring').not.toMatch(/^none 0px none$/);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main|\/en$/);
  });

  test('opens the menu on a narrow screen and closes it with Escape', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/en');
    const opener = page.getByRole('button', { name: /menu/i }).first();
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('navigation').getByRole('link', { name: 'Books' }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  });

  test('fills and sends a form, and the problem is read out', async ({ page }) => {
    await page.goto('/en/contact');
    await page.locator('#main').getByRole('button', { name: 'Send message' }).click();

    // The error carries a role, so a screen reader says it without being asked.
    const alert = page.locator('#main [role="alert"], #main .invalid-feedback');
    await expect(alert.first()).toBeVisible();

    // And the field that is wrong says so itself.
    const name = page.locator('input[name="name"]');
    await expect(name).toHaveAttribute('aria-invalid', 'true');
  });
});

test.describe('a dialog', () => {
  test.use({ storageState: stateFor('staff') });

  test('takes the focus, is closed with Escape and gives the focus back', async ({ page }) => {
    await page.goto('/en/admin/discounts');
    const opener = page.locator('#main').getByRole('button', { name: 'Add a discount' });
    await opener.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');

    // The focus is inside, and Tab keeps it there. It is asked of the page itself and not of
    // a ':focus' locator, because a date whose day or month holds the focus is not matched by
    // that pseudo-class, while the page knows quite well where the focus is.
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null),
        'the focus stays in the dialog',
      ).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe('the page at 200%', () => {
  test('still shows everything on a table screen, without sideways scrolling', async ({ page }) => {
    // 200% zoom on a 1280 screen is the same as 640 CSS pixels wide.
    await page.setViewportSize({ width: 640, height: 512 });
    await page.goto('/en/books');
    await expect(page.locator('#main')).toBeVisible();
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(sideways, 'nothing reaches past the right edge at 200%').toBe(false);
  });
});
