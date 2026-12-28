import { expect, lastMailTo, linkIn, test } from './soz';

/**
 * Phase `flows` (§5.9): the whole road of an account — register, read the mail, confirm, sign in,
 * forget the password, set a new one and sign out. Mail is switched off in `.env.golive`, so the
 * mail is read where it really is: the outbox table (§2.2, never a real address).
 */
test.describe('an account', () => {
  test('is made, confirmed, signed in to, reset and signed out', async ({ page }) => {
    const mark = Date.now().toString(36);
    const address = `go-live-${mark}@soz.invalid`;
    const password = 'Aardbei-2026-zon';

    // ---- register
    await page.goto('/en/account/register');
    await page.locator('input[name="firstName"]').fill('Go');
    await page.locator('input[name="lastName"]').fill('Live');
    await page.locator('input[name="email"]').fill(address);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="terms"]').check();
    // A form that is filled in under two seconds is refused as a machine's work
    // (`AuthService.checkSpamTrap`), and on a warm machine the typing above takes less than
    // that. The test waits the way a person would read the sentence it just ticked.
    await page.waitForTimeout(2200);
    await page.locator('#main').getByRole('button', { name: 'Create account' }).click();
    await expect(page.locator('#main')).toContainText('Check your email');

    // ---- the mail, and the link in it
    const link = linkIn(lastMailTo(address));
    expect(link).toContain('/en/account/verify');
    await page.goto(link.replace(/^https?:\/\/[^/]+/, ''));
    await expect(page.locator('#main')).toContainText('Your email address is confirmed');

    // ---- sign in
    await page.goto('/en/account/login');
    await page.locator('input[name="email"]').fill(address);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('#main').getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/en\/account/);
    await expect(page.locator('#main')).toContainText('Go');

    // ---- sign out
    // The band shows the name of whoever is signed in; behind it sits the sign-out.
    await page.getByRole('button', { name: 'Go Live' }).first().click();
    await page.getByRole('button', { name: /sign out/i }).first().click();
    await page.waitForURL(/\/en(\/)?$|\/en\/account\/login/);
    await page.goto('/en/account/orders');
    await page.waitForURL(/\/en\/account\/login/);

    // ---- forgotten password
    await page.goto('/en/account/forgot');
    await page.locator('input[name="email"]').fill(address);
    await page.locator('#main').getByRole('button', { name: 'Send the link' }).click();
    await expect(page.locator('#main')).toContainText('the link has been sent');

    const reset = linkIn(lastMailTo(address));
    expect(reset).toContain('/en/account/reset');
    await page.goto(reset.replace(/^https?:\/\/[^/]+/, ''));
    const newPassword = 'Zonnebloem-2027-ij';
    await page.locator('input[name="password"]').first().fill(newPassword);
    await page.locator('#main').getByRole('button', { name: 'Save password' }).click();
    await expect(page.locator('#main')).toContainText('Your password has changed');

    // ---- and the new password is the one that works
    await page.goto('/en/account/login');
    await page.locator('input[name="email"]').fill(address);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('#main').getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('#main')).toContainText('The email address or the password is not right.');
    await page.locator('input[name="password"]').fill(newPassword);
    await page.locator('#main').getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/en\/account/);
  });

  test('says the same thing about an address that is not there', async ({ page }) => {
    await page.goto('/en/account/forgot');
    await page.locator('input[name="email"]').fill('nobody-at-all@soz.invalid');
    await page.locator('#main').getByRole('button', { name: 'Send the link' }).click();
    await expect(page.locator('#main')).toContainText('the link has been sent');
  });
});
