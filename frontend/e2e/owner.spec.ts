import { expect } from '@playwright/test';
import { ask, stateFor, test } from './soz';

/** The rooms that belong to the owner alone: the people, the money and the paperwork. */
test.describe('the owner', () => {
  test.use({ storageState: stateFor('owner') });

  const stamp = Date.now();

  test('changes a role, blocks an account, and finds a person by address', async ({ page }) => {
    // The role change ends every session of that person, so this test does not touch a demo
    // account that another test is signed in with: it makes one of its own, in the test
    // database only, with the same password as the demo reader.
    const address = `go-live-role-${stamp}@example.test`;
    ask(
      'INSERT INTO users (email, password_hash, role, enabled, email_verified_at, locale,' +
        ` first_name, last_name) SELECT '${address}', password_hash, 'READER', true,` +
        " now(), 'en', 'Go', 'Live' FROM users WHERE email = 'lezer@demo.sozpublishing.nl'",
    );

    await page.goto('/en/admin/users');
    await page.locator('#user-search').fill(address);
    await page.locator('#main').getByRole('button', { name: 'Apply' }).click();

    const row = page.locator('#main').locator('tr', { hasText: address });
    await expect(row).toContainText('Reader');

    await row.getByRole('button', { name: 'Edit' }).click();
    await row.getByRole('combobox', { name: 'Role' }).selectOption('STAFF');
    await row.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => ask(`SELECT role FROM users WHERE email = '${address}'`)).toBe('STAFF');

    // Every such change is written down.
    expect(ask("SELECT count(*) FROM audit_log WHERE action = 'user.role.changed'")).not.toBe('0');

    // And the account can be shut.
    await row.getByRole('button', { name: 'Edit' }).click();
    await row.getByRole('combobox', { name: 'Account' }).selectOption('false');
    await row.getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => ask(`SELECT enabled FROM users WHERE email = '${address}'`)).toBe('f');
  });

  test('books a cost and takes the costs out as a file', async ({ page }) => {
    const note = `go-live cost ${stamp}`;
    await page.goto('/en/admin/finance/costs');
    await page.locator('#main').getByRole('button', { name: 'Add a cost' }).click();

    await page.locator('input[name="description"]').fill(note);
    await page.locator('input[name="amount"]').fill('125.00');
    await page.locator('input[name="incurredOn"]').fill('2026-06-01');

    // A cost that belongs to nothing is refused, and the screen says what is missing.
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('body')).toContainText('Choose the book or the project');

    await page.locator('select[name="bookId"]').selectOption({ index: 1 });
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();
    expect(ask(`SELECT count(*) FROM costs WHERE description = '${note}'`)).toBe('1');

    const file = page.waitForEvent('download');
    await page.locator('#main').getByRole('button', { name: 'Export' }).click();
    expect((await file).suggestedFilename()).toMatch(/\.csv$/);
  });

  test('ends an agreement, opens the next one, and refuses an overlap', async ({ page }) => {
    // There has to be a running one to end, whatever an earlier run of this test left behind.
    ask("UPDATE agreements SET ends_on = NULL WHERE ends_on >= current_date - 1");
    await page.goto('/en/admin/finance/agreements');

    // An agreement is never changed: a running one is ended, and the next one starts later.
    const running = page.locator('#main').locator('tr', { hasText: '1 January 2026' }).first();
    await running.getByRole('button', { name: 'End it' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'End it' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.locator('#main').getByRole('button', { name: 'Add an agreement' }).click();
    const dialog = page.getByRole('dialog');
    const author = (await dialog.locator('select[name="authorId"] option').nth(1).innerText()).trim();

    // The writer this test works with starts without an open agreement, whatever ran before.
    const quoted = author.replace(/'/g, "''");
    ask(
      'DELETE FROM agreements WHERE ends_on IS NULL AND author_id IN' +
        ` (SELECT id FROM authors WHERE name = '${quoted}')`,
    );
    const open = (): string =>
      ask(
        'SELECT count(*) FROM agreements WHERE ends_on IS NULL AND author_id IN' +
          ` (SELECT id FROM authors WHERE name = '${quoted}')`,
      );
    expect(open(), 'the writer starts free').toBe('0');

    const fill = async (): Promise<void> => {
      await dialog.locator('select[name="authorId"]').selectOption({ index: 1 });
      await dialog.locator('select[name="bookId"]').selectOption({ index: 1 });
      await dialog.locator('select[name="model"]').selectOption('FIXED_PER_COPY');
      await dialog.locator('input[name="amountPerCopy"]').fill('1.50');
      await dialog.locator('input[name="startsOn"]').fill('2027-01-01');
      await dialog.getByRole('button', { name: 'Save' }).click();
    };

    await fill();
    await expect.poll(open).toBe('1');

    // The same writer and the same book may not run twice at once.
    await page.locator('#main').getByRole('button', { name: 'Add an agreement' }).click();
    await fill();
    await expect(page.locator('#main')).toContainText('There is already an agreement');
    expect(open(), 'nothing was written twice').toBe('1');

    // And one that has not begun cannot be ended today; the screen says why.
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    const future = page.locator('#main').locator('tr', { hasText: '1 January 2027' }).first();
    await future.getByRole('button', { name: 'End it' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'End it' }).click();
    await expect(page.locator('#main')).toContainText('has not started yet');
  });

  test('records a payout and sees it in the history', async ({ page }) => {
    await page.goto('/en/admin/finance/payouts');
    await page.locator('#main').getByRole('button', { name: 'Record a payout' }).click();

    await page.locator('select[name="authorId"]').selectOption({ index: 1 });
    await page.locator('input[name="amount"]').fill('75.00');
    await page.locator('input[name="paidOn"]').fill('2026-06-02');
    await page.locator('input[name="method"]').fill('bank');
    await page.locator('input[name="reference"]').fill(`GOLIVE-${stamp}`);
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();
    expect(ask(`SELECT count(*) FROM royalty_payouts WHERE reference = 'GOLIVE-${stamp}'`)).toBe('1');
  });

  test('writes an invoice and moves it to sent and paid', async ({ page }) => {
    const customer = `Go Live ${stamp}`;
    await page.goto('/en/admin/finance/invoices');
    await page.locator('#main').getByRole('button', { name: 'Create an invoice' }).click();

    const dialog = page.getByRole('dialog');
    await dialog.locator('input[name="customerName"]').fill(customer);
    await dialog.locator('input[name="customerEmail"]').fill('go-live@example.test');
    await dialog.locator('input[name="issuedOn"]').fill('2026-06-03');
    await dialog.getByLabel('Description').fill('Editing');
    await dialog.getByLabel('Quantity').fill('2');
    await dialog.getByLabel('Unit price').fill('50');
    await dialog.getByRole('button', { name: 'Save' }).click();

    const numberOf = (): string =>
      ask(`SELECT number FROM invoices WHERE customer_name = '${customer}' ORDER BY id DESC LIMIT 1`);
    await expect.poll(numberOf).not.toBe('');
    const number = numberOf();

    // The invoice list sifts while you type, so there is nothing to press.
    await page.locator('#invoice-search').fill(customer);
    const row = page.locator('#main').locator('tr', { hasText: customer });
    await expect(row).toContainText('Draft');

    // Sent, then paid: the invoice walks the whole way, and the number never changes.
    await row.getByRole('link', { name: 'Invoice details' }).click();
    await page.locator('#main').getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.locator('#main')).toContainText('Sent');

    await page.locator('input[name="amount"]').fill('109');
    await page.locator('input[name="paidOn"]').fill('2026-06-04');
    await page.locator('#main').getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#main')).toContainText('Paid');
    expect(ask(`SELECT status FROM invoices WHERE number = '${number}'`)).toBe('PAID');
  });

  test('reads the year report and takes it out as a file', async ({ page }) => {
    await page.goto('/en/admin/finance/reports');
    await expect(page.locator('#main')).toContainText('Total');

    const file = page.waitForEvent('download');
    await page.locator('#main').getByRole('button', { name: 'Export' }).click();
    expect((await file).suggestedFilename()).toMatch(/\.csv$/);
  });

  test('sees in the log who changed what', async ({ page }) => {
    await page.goto('/en/admin/audit');
    // The owner changed a role a moment ago, so their own hand is the newest line.
    await expect(page.locator('#main')).toContainText('eigenaar@demo.sozpublishing.nl');
  });
});
