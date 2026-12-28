import { expect, Page } from '@playwright/test';
import { ask, stateFor, test } from './soz';

/** The admin lists search from a field on the page, not from the address. */
async function search(page: Page, fieldId: string, text: string): Promise<void> {
  await page.locator(`#${fieldId}`).fill(text);
  await page.locator('#main').getByRole('button', { name: 'Apply' }).click();
}

/** A text that lives in four languages is typed on its English tab, because English is the job. */
async function english(page: Page, label: string, name: string, text: string): Promise<void> {
  await page
    .locator('#main')
    .getByRole('tablist', { name: label, exact: true })
    .getByRole('tab', { name: 'English' })
    .click();
  await page.locator(`[name="${name}-en"]`).fill(text);
}

test.describe('the staff', () => {
  test.use({ storageState: stateFor('staff') });

  const stamp = Date.now();

  test('adds a book, edits it, and sees it on the shelf', async ({ page }) => {
    const slug = `go-live-book-${stamp}`;
    await page.goto('/en/admin/books');
    await page.locator('#main').getByRole('link', { name: 'Add a book' }).click();

    await english(page, 'Title', 'title', 'A book for the go-live');
    await page.locator('input[name="slug"]').fill(slug);
    await page.locator('select[name="language"]').selectOption('en');
    await page.locator('input[name="price"]').fill('21.50');
    await page.locator('input[name="weightGrams"]').fill('400');

    // Without a writer the screen says so instead of letting the server refuse it.
    await page.locator('#main').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#main')).toContainText('Choose at least one writer');

    await page.locator('select[name="authorIds"]').selectOption({ index: 0 });
    await page.locator('#main').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();

    expect(ask(`SELECT count(*) FROM books WHERE slug = '${slug}'`), 'the book was kept').toBe('1');

    // The same screen, opened again, carries what was typed, and takes a change.
    await page.reload();
    await expect(page.locator('input[name="slug"]')).toHaveValue(slug);
    await page.locator('input[name="price"]').fill('23.00');
    await page.locator('#main').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();
    expect(ask(`SELECT price FROM books WHERE slug = '${slug}'`)).toBe('23.00');

    await page.goto('/en/admin/books');
    await search(page, 'book-search', 'go-live');
    await expect(page.locator('#main')).toContainText('A book for the go-live');

    // Removing a book for good belongs to the owner alone, so the staff is not offered it.
    const remove = page.locator('#main').getByRole('button', { name: 'Remove book' }).first();
    await expect(remove).toBeDisabled();
  });

  test('adds an author and changes the name', async ({ page }) => {
    const slug = `go-live-author-${stamp}`;
    await page.goto('/en/admin/authors');
    await page.locator('#main').getByRole('link', { name: 'Add an author' }).click();

    await page.locator('input[name="name"]').fill('Go Live Writer');
    await page.locator('input[name="slug"]').fill(slug);
    await page.locator('#main').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();

    await page.locator('input[name="name"]').fill('Go Live Writer the Second');
    await page.locator('#main').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();
    expect(ask(`SELECT name FROM authors WHERE slug = '${slug}'`)).toBe('Go Live Writer the Second');
  });

  test('writes a post and removes it again', async ({ page }) => {
    const slug = `go-live-post-${stamp}`;
    await page.goto('/en/admin/posts');
    await page.locator('#main').getByRole('link', { name: 'Add a post' }).click();

    await page.locator('input[name="slug"]').fill(slug);
    await english(page, 'Title', 'title', 'A post for the go-live');
    await page.locator('#main').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();
    expect(ask(`SELECT count(*) FROM posts WHERE slug = '${slug}'`)).toBe('1');

    await page.goto('/en/admin/posts');
    await search(page, 'post-search', 'go-live');
    await page.locator('#main').getByRole('button', { name: 'Remove this post?' }).first().click();
    await page.getByRole('button', { name: 'Remove this post?' }).last().click();
    await expect(page.getByText('Post removed')).toBeVisible();
    expect(ask(`SELECT count(*) FROM posts WHERE slug = '${slug}'`)).toBe('0');
  });

  test('makes a discount code, switches it off and removes it', async ({ page }) => {
    const code = `GOLIVE${stamp}`.slice(0, 20);
    await page.goto('/en/admin/discounts');
    await page.locator('#main').getByRole('button', { name: 'Add a discount' }).click();

    await page.locator('input[name="code"]').fill(code);
    await page.locator('input[name="percentage"]').fill('10');
    await page.locator('input[name="startsOn"]').fill('2026-01-01');
    await page.locator('input[name="endsOn"]').fill('2026-12-31');
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    expect(ask(`SELECT count(*) FROM discount_codes WHERE upper(code) = upper('${code}')`)).toBe('1');

    const row = page.locator('#main').locator('tr', { hasText: code });
    await row.getByRole('button', { name: 'Edit' }).click();
    await row.getByRole('combobox', { name: 'Active' }).selectOption('false');
    await row.getByRole('button', { name: 'Save' }).click();
    await expect(row).toContainText('No');

    await row.getByRole('button', { name: 'Remove code' }).click();
    await page.getByRole('button', { name: 'Remove code' }).last().click();
    await expect(page.getByText('The discount code has been removed')).toBeVisible();
    expect(ask(`SELECT count(*) FROM discount_codes WHERE upper(code) = upper('${code}')`)).toBe('0');
  });

  test('moves an order one step on, and the step is kept after a refresh', async ({ page }) => {
    const number = ask(
      "SELECT number FROM orders WHERE status = 'PAID' ORDER BY id DESC LIMIT 1",
    );
    test.skip(number === '', 'no paid order in the test database');

    await page.goto('/en/admin/orders');
    await search(page, 'order-search', number);
    const row = page.locator('#main').locator('tr', { hasText: number });
    await row.getByRole('button', { name: 'Edit' }).click();
    await row.getByRole('combobox', { name: 'New status' }).selectOption('PACKED');
    await row.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();

    // A refresh forgets the search, so the order is looked up again, as a person would.
    await page.reload();
    await search(page, 'order-search', number);
    await expect(page.locator('#main').locator('tr', { hasText: number })).toContainText('Packed');
    expect(ask(`SELECT status FROM orders WHERE number = '${number}'`)).toBe('PACKED');
  });

  test('books a stock movement, with a reason, and refuses an empty one', async ({ page }) => {
    await page.goto('/en/admin/stock');
    const title = 'The Mountain of Memories';
    const before = Number(
      ask(
        "SELECT stock FROM books WHERE title->>'en' = 'The Mountain of Memories'" +
          " OR title->>'nl' = 'The Mountain of Memories' ORDER BY id LIMIT 1",
      ),
    );

    await page.locator('select[name="bookId"]').selectOption({ label: title });

    // A movement of nothing cannot be booked at all: the button stays shut.
    await expect(
      page.locator('#main').getByRole('button', { name: 'Book the movement' }),
    ).toBeDisabled();

    await page.locator('input[name="quantity"]').fill('3');
    await page.locator('#stock-reason').selectOption('PRINT_RUN');
    await page.locator('#main').getByRole('button', { name: 'Book the movement' }).click();
    await expect(page.getByText('Saved')).toBeVisible();

    await expect
      .poll(() =>
        Number(
          ask(
            "SELECT stock FROM books WHERE title->>'en' = 'The Mountain of Memories'" +
              " OR title->>'nl' = 'The Mountain of Memories' ORDER BY id LIMIT 1",
          ),
        ),
      )
      .toBe(before + 3);
  });

  test('is kept out of the owner rooms', async ({ page }) => {
    await page.goto('/en/admin/users');
    await expect(page).toHaveURL(/\/en\/admin$/);
  });
});
