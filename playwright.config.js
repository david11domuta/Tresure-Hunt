import { defineConfig, devices } from '@playwright/test';

// End-to-end browser tests. They run against local Firebase emulators, never production.
//   npm run test:e2e         headless
//   npm run test:e2e:ui      Playwright UI (watch / debug)
const PORT = 5174;

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  globalSetup: './e2e/global-setup.js',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    permissions: ['camera'],
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
    },
  },
  projects: [{ name: 'mobile-chrome', use: { ...devices['Pixel 7'] } }],
  webServer: [
    {
      command: 'firebase emulators:start --only auth,firestore,storage --project demo-tresure-hunt-6a7b6',
      port: 9199,
      timeout: 120_000,
      reuseExistingServer: true,
    },
    {
      command: `npx vite --mode emulators --port ${PORT} --strictPort --host 127.0.0.1`,
      url: `http://127.0.0.1:${PORT}`,
      timeout: 60_000,
      reuseExistingServer: true,
    },
  ],
});
