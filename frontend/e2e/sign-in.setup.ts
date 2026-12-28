import { mkdirSync } from 'node:fs';
import { test as setup } from '@playwright/test';
import { AUTH, PEOPLE, Role, freshAddress, signIn, stateFor } from './soz';

/**
 * One sign-in per role, saved and then reused by every test, so no test spends its time on the
 * login form (§5.9). The files live in e2e/.auth and are never committed.
 */
for (const role of Object.keys(PEOPLE) as Role[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    mkdirSync(AUTH, { recursive: true });
    // Each sign-in from its own address, so a run never spends another one's rate limit.
    await page.context().setExtraHTTPHeaders({ 'X-Forwarded-For': freshAddress() });
    await signIn(page, role);
    // The cookie bar sits over the foot of a long page, so the choice is made once, as a
    // person makes it, and travels with the saved sign-in.
    await page.getByRole('button', { name: 'Refuse' }).click();
    await page.context().storageState({ path: stateFor(role) });
  });
}
