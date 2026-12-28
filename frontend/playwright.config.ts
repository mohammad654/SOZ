import { defineConfig, devices } from '@playwright/test';

/**
 * Phase `flows` of the go-live run (GO-LIVE.md §5.9): the real application in a real Chromium,
 * against the API and the server-rendered bundle that `.env.golive` points at. Three things have
 * to be up, as Caddy would have them up together:
 *
 *   ./go-live/run.sh api     the API on 8081, against `soz_test` — never the working database
 *   ./go-live/run.sh ssr     the built bundle on 4302 (`cd frontend && npm run build` first)
 *   ./go-live/run.sh site    one address for both on 4300, which is what the browser opens; the
 *                            API allows that address, so the browser's own origin is accepted
 *
 * Then `./go-live/run.sh e2e`, or `cd frontend && npx playwright test`.
 */
const SITE = process.env['SOZ_E2E_SITE'] ?? 'http://localhost:4300';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: SITE,
    locale: 'en-GB',
    // A test that passes leaves nothing behind; a test that fails leaves its whole trace.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    actionTimeout: 15_000,
  },
  projects: [
    { name: 'signin', testMatch: /sign-in\.setup\.ts/, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium',
      testIgnore: /sign-in\.setup\.ts/,
      dependencies: ['signin'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
