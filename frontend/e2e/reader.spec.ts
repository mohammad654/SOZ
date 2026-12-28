import { expect, signIn, stateFor, test } from './soz';

/**
 * Phase `flows` (§5.9), the reader: their own data, their orders, a review of a book they bought,
 * and a favourites list that is kept when they sign in.
 */
test.describe('a reader', () => {
  test.use({ storageState: stateFor('reader') });

  test('sees their data, changes it and finds their orders', async ({ page }) => {
    await page.goto('/en/account');
    await expect(page.locator('#main')).toContainText('Welcome');

    await page.goto('/en/account/profile');
    const phone = `+31 6 ${Date.now().toString().slice(-8)}`;
    await page.locator('input[name="phone"]').fill(phone);
    await page.locator('#main').getByRole('button', { name: 'Save' }).first().click();
    await page.reload();
    await expect(page.locator('input[name="phone"]')).toHaveValue(phone);

    await page.goto('/en/account/orders');
    const order = page.locator('#main a[href*="/en/order/"]').first();
    await expect(order).toBeVisible();
    await order.click();
    await page.waitForURL(/\/en\/order\//);
    await expect(page.locator('#main')).toContainText('Total');

    await page.goto('/en/account/favourites');
    await expect(page.locator('#main')).toBeVisible();
    await page.goto('/en/account/invitations');
    await expect(page.locator('#main')).toBeVisible();
    await page.goto('/en/account/offers');
    await expect(page.locator('#main')).toBeVisible();
  });

  test('writes a review of a book they bought, and takes it back', async ({ page }) => {
    await page.goto('/en/books/ciyaye-biranjnan');
    await page.getByRole('tab', { name: 'Reviews' }).click();
    await page.locator('#main').getByRole('button', { name: 'Write a review' }).click();

    // The radio sits behind its star, so the reader clicks the star, as a reader does.
    await page.getByRole('radio', { name: '5 out of 5' }).click({ force: true });
    await page.locator('input[name="reviewTitle"]').fill('A go-live review');
    await page.locator('textarea[name="reviewBody"]').fill('Read in one evening, and read again.');
    await page.locator('#main').getByRole('button', { name: 'Send the review' }).click();
    // The confirmation is a toast beside the main band, so the test reads it where it appears.
    await expect(page.getByText('Your review has reached us')).toBeVisible();

    await page.goto('/en/account/reviews');
    await expect(page.locator('#main')).toContainText('A go-live review');
    await expect(page.locator('#main')).toContainText('Being read');

    await page.locator('#main').getByRole('button', { name: 'Delete' }).first().click();
    await expect(page.getByText('Your review has been removed')).toBeVisible();
    await expect(page.locator('#main')).not.toContainText('A go-live review');
  });
});

test.describe('a visitor who signs in', () => {
  test('keeps the favourites they gathered first', async ({ page }) => {
    await page.goto('/en/store');
    await page.locator('#main a[href*="/en/books/"]').first().click();
    await page.waitForURL(/\/en\/books\/[^/]+$/);
    const title = await page.locator('h1').first().innerText();
    await page.getByRole('button', { name: /favourites/i }).first().click();

    await signIn(page, 'reader');
    await page.goto('/en/account/favourites');
    await expect(page.locator('#main')).toContainText(title.trim().split('\n')[0]);
  });
});
