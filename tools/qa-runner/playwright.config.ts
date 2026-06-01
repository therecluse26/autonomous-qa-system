import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config kept minimal. The runner orchestrates Playwright directly
 * (via the `playwright` package) rather than through @playwright/test, so this
 * file only exists for future test files (e.g., `pnpm exec playwright test`)
 * that may run alongside missions.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  fullyParallel: true,
  use: {
    headless: true,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
