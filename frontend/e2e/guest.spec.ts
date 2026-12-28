import { expect, test } from './soz';

/**
 * Phase `flows` (§5.9), the visitor nobody knows: the home page, finding a book, looking inside
 * it, keeping it, the basket and the road to the quotation — which is where paying would begin
 * and where this test stops, because payments are out of scope (§2.8).
 */
test.describe('a visitor', () => {
  test('finds a book, looks inside it, keeps it and fills a basket', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('h1')).toBeVisible();

    // ---- find a book through the search in the band
    await page.locator('.search-go').click();
    const search = page.locator('input[name="q"], input[type="search"]').first();
    await search.fill('book');
    await search.press('Enter');
    await page.waitForURL(/\/en\/books/);
    const firstBook = page.locator('#main a[href*="/en/books/"]').first();
    await expect(firstBook).toBeVisible();
    const bookPath = await firstBook.getAttribute('href');
    await firstBook.click();
    await page.waitForURL(/\/en\/books\/[^/]+$/);
    await expect(page.locator('h1')).toBeVisible();

    // ---- look inside
    const lookInside = page.getByRole('button', { name: 'Look inside' });
    if (await lookInside.count()) {
      await lookInside.first().click();
      await expect(page.locator('#main img').first()).toBeVisible();
    }

    // ---- keep it in favourites
    const keep = page.getByRole('button', { name: /favourites/i }).first();
    await keep.click();
    await expect(page.locator('a[href$="/account/favourites"], a[href*="favourites"]').first())
      .toBeVisible();

    // ---- and into the basket
    await page.getByRole('button', { name: 'Add to basket' }).first().click();
    await page.goto('/en/cart');
    await expect(page.getByRole('heading', { name: 'Basket' })).toBeVisible();
    await expect(page.locator('#main')).toContainText('Total');

    // ---- the page survives a refresh and the back button
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Basket' })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${bookPath}$`));
    await page.goForward();
    await expect(page.getByRole('heading', { name: 'Basket' })).toBeVisible();
  });

  test('walks to the quotation and is told that nothing is paid yet', async ({ page }) => {
    await page.goto('/en/store');
    await page.locator('#main a[href*="/en/books/"]').first().click();
    await page.waitForURL(/\/en\/books\/[^/]+$/);
    await page.getByRole('button', { name: 'Add to basket' }).first().click();

    await page.goto('/en/cart');
    await page.getByRole('link', { name: 'Continue to your details' }).click();
    await page.waitForURL(/\/en\/checkout/);
    await expect(page.locator('#main')).toContainText('Nothing is ordered and nothing is paid here yet.');

    await page.locator('input[name="email"]').fill('go-live-visitor@soz.invalid');
    await page.locator('input[name="firstName"]').fill('Go');
    await page.locator('input[name="lastName"]').fill('Live');
    await page.locator('input[name="address"], input[name="addressLine1"]').first().fill('Teststraat 1');
    await page.locator('input[name="postalCode"]').fill('1011 AA');
    await page.locator('input[name="city"]').fill('Amsterdam');

    // Pressed twice on purpose: a double click may never make two quotations.
    const submit = page.locator('#main').getByRole('button', { name: 'See the quotation' });
    await submit.dblclick();
    await page.waitForURL(/\/en\/quote\//, { timeout: 30_000 });
    await expect(page.locator('#main')).toContainText('Total');
  });

  test('is sent to the sign-in page when a screen is not theirs', async ({ page }) => {
    await page.goto('/en/account/orders');
    await page.waitForURL(/\/en\/account\/login/);
    await expect(page.locator('#main')).toContainText('Sign in');

    await page.goto('/en/admin/books');
    await page.waitForURL(/\/en\/account\/login/);
  });
});
