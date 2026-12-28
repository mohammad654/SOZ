import { expect } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ask, stateFor, test } from './soz';

/**
 * The road a writer walks: a manuscript comes in over the public form, and in the portal the
 * writer follows the project, gives or withholds approval, and opens what was shared with them.
 */
test.describe('a visitor who sends a manuscript', () => {
  test('sends it and is thanked', async ({ page }) => {
    const address = `go-live-writer-${Date.now()}@example.test`;
    await page.goto('/en/publish');

    await page.locator('input[name="name"]').fill('Go Live');
    await page.locator('input[name="email"]').fill(address);
    await page.locator('input[name="title"]').fill('A manuscript for the go-live');
    await page.locator('textarea[name="summary"]').fill('Written to prove the road still carries.');

    const folder = mkdtempSync(join(tmpdir(), 'soz-e2e-'));
    const manuscript = join(folder, 'manuscript.pdf');
    writeFileSync(manuscript, '%PDF-1.4\n% a manuscript that is only a few bytes long\n');
    await page.locator('input[type="file"]').setInputFiles(manuscript);
    await page.locator('input[name="consent"]').check();

    await page.locator('#main').getByRole('button', { name: 'Send manuscript' }).click();
    await expect(page.locator('#main')).toContainText('Your manuscript has reached us');

    // The form is only believed once: the manuscript really stands in the table.
    expect(
      ask(`SELECT count(*) FROM manuscripts WHERE email = '${address}'`),
      'the manuscript was kept',
    ).toBe('1');
  });

  test('is told what is missing when the form is empty', async ({ page }) => {
    await page.goto('/en/publish');
    await page.locator('#main').getByRole('button', { name: 'Send manuscript' }).click();
    await expect(page.locator('#main')).toContainText('Please tell us your name');
    await expect(page.locator('#main')).not.toContainText('Your manuscript has reached us');
  });
});

test.describe('a writer', () => {
  test.use({ storageState: stateFor('writer') });

  /** The decision is given once, so the project is put back on the step that asks for it. */
  const waitingProject = (): string => {
    const project = ask(
      "UPDATE projects SET phase = 'AUTHOR_APPROVAL', approval_asked_at = now()," +
        ' approved_at = NULL, changes_asked_at = NULL' +
        " WHERE title = 'Bîra Çiyê' RETURNING public_id",
    );
    expect(project, 'the demo project that waits for the writer').not.toBe('');
    return project;
  };

  test('follows their book and asks for changes', async ({ page }) => {
    const project = waitingProject();

    await page.goto('/en/writer/projects');
    await expect(page.locator('#main')).toContainText('Waiting for your approval');
    await page.locator('#main').getByRole('link', { name: /Bîra Çiyê/ }).click();
    await expect(page).toHaveURL(new RegExp(`/en/writer/projects/${project}$`));
    await expect(page.locator('#main')).toContainText('What happened');

    // Asking for changes without a word is refused, as the label says.
    await page.locator('#main').getByRole('button', { name: 'I want changes' }).click();
    await expect(page.locator('#main')).toContainText('Please write what should change');

    await page.locator('textarea[name="comment"]').fill('Please set the title page in Bodoni.');
    await page.locator('#main').getByRole('button', { name: 'I want changes' }).click();
    await expect(page.getByText('Your request for changes has been passed on')).toBeVisible();

    // After the decision the page no longer asks for one, not even after a refresh.
    await page.reload();
    await expect(page.locator('#main')).not.toContainText('Your approval');
  });

  test('approves the book, and the approval is not asked twice', async ({ page }) => {
    const project = waitingProject();
    await page.goto(`/en/writer/projects/${project}`);

    // A double click must not pass the approval on twice.
    const approve = page.locator('#main').getByRole('button', { name: 'Approve, start printing' });
    await approve.dblclick();
    await expect(page.getByText('Your approval has been passed on')).toBeVisible();
    await expect(page.locator('#main')).toContainText('Approved on');

    await page.goto('/en/writer/projects');
    await expect(page.locator('#main')).not.toContainText('Waiting for your approval');
  });

  test('opens a document that was shared with them', async ({ page }) => {
    await page.goto('/en/writer/documents');
    await expect(page.locator('#main')).toContainText('Drukproef (demo)');

    const download = page.waitForEvent('download');
    await page.locator('#main').getByRole('button', { name: 'Download' }).first().click();
    expect((await download).suggestedFilename()).not.toBe('');
  });

  test('is kept out of the shelves that belong to the staff', async ({ page }) => {
    // Signed in, but not as staff: the guard sends them home, not to the sign-in page.
    await page.goto('/en/admin/books');
    await expect(page).toHaveURL(/\/en$/);
  });
});

test.describe('a writer whose session has ended', () => {
  test.use({ storageState: stateFor('writer') });

  test('is sent to the sign-in page', async ({ page, context }) => {
    await page.goto('/en/writer');
    await expect(page.locator('#main')).toBeVisible();

    await context.clearCookies({ name: 'SOZSESSION' });
    await page.goto('/en/writer/royalties');
    await expect(page).toHaveURL(/\/en\/account\/login/);
  });
});
