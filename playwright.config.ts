import { defineConfig, devices } from '@playwright/test';
import { BASE_URL } from './tests/support/e2e-setup';

/**
 * The game in a real browser (`tests/<module>/<subject>.e2e.ts`), against the
 * app and the throwaway Redis that `tests/support/e2e-setup.ts` starts.
 */
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.e2e.ts',
  globalSetup: './tests/support/e2e-setup.ts',
  fullyParallel: true,
  // Half the cores (the default) is a browser each, next to the dev server:
  // enough to run a laptop out of memory.
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
});
