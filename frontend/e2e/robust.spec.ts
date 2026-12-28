import { ask, expect, stateFor, test } from './soz';

/**
 * What a day does to a page: a refresh, the back button, an impatient second click, a session
 * that has run out, a role that is not allowed, and an API that answers nothing at all.
 */
test.describe('a page under an ordinary day', () => {
  test('keeps the basket over a refresh and the back button', async ({ page }) => {
    await page.goto('/en/store');
    await page.locator('#main').getByRole('button', { name: 'Add to basket' }).first().click();
    await page.goto('/en/cart');
    await expect(page.locator('#main')).toContainText('Total');

    await page.reload();
    await expect(page.locator('#main')).toContainText('Total');

    await page.goBack();
    await page.goForward();
    await expect(page.locator('#main')).toContainText('Total');
  });

  test('sends one message when the send button is pressed twice', async ({ page }) => {
    const mark = `go-live double ${Date.now()}`;
    await page.goto('/en/contact');
    await page.locator('input[name="name"]').fill('Go Live');
    await page.locator('input[name="email"]').fill('go-live@example.test');
    await page.locator('textarea[name="message"]').fill(mark);

    await page.locator('#main').getByRole('button', { name: 'Send message' }).dblclick();
    await expect(page.locator('#main')).toContainText('Thank you');
    expect(
      ask(`SELECT count(*) FROM contact_messages WHERE message = '${mark}'`),
      'one press, one message',
    ).toBe('1');
  });

  test('says so when the API answers nothing at all', async ({ page }) => {
    // The first page comes rendered from the server, so the shop is opened from inside the
    // site: then the list is fetched by the browser, which is what is cut off here.
    await page.goto('/en');
    await page.route('**/api/v1/public/books**', (route) => route.abort('failed'));
    await page.locator('#main').getByRole('link', { name: 'Books' }).first().click();
    await expect(page.locator('#main')).toContainText('could not be loaded');

    // And it tries again when asked to.
    await page.unroute('**/api/v1/public/books**');
    await page.locator('#main').getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('#main')).not.toContainText('could not be loaded');
  });
});

test.describe('a reader whose session has run out', () => {
  test.use({ storageState: stateFor('reader') });

  test('is sent to the sign-in page and comes back to where they were', async ({
    page,
    context,
  }) => {
    await page.goto('/en/account/orders');
    await expect(page.locator('#main')).toBeVisible();

    await context.clearCookies({ name: 'SOZSESSION' });
    await page.goto('/en/account/orders');
    await expect(page).toHaveURL(/\/en\/account\/login\?returnTo=/);
    await expect(page).toHaveURL(/orders/);
  });
});

test.describe('a reader in a room that is not theirs', () => {
  test.use({ storageState: stateFor('reader') });

  test('is turned away from the writer portal and from the admin', async ({ page }) => {
    await page.goto('/en/writer');
    await expect(page).toHaveURL(/\/en\/account$/);

    await page.goto('/en/admin/orders');
    await expect(page).toHaveURL(/\/en$/);
  });
});
