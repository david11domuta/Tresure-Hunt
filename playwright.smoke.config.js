import { defineConfig, devices } from '@playwright/test';

// Smoke test against the LIVE site (https://break-the-snooze.web.app).
// Creates a team named "TEST smoke – ștergeți" and uploads one photo, to prove that
// Firestore + Storage rules work in production. Delete that team from the admin panel afterwards.
//   npm run test:smoke
export default defineConfig({
  testDir: './e2e-smoke',
  timeout: 60_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: 'list',
  use: { baseURL: process.env.SMOKE_URL || 'https://break-the-snooze.web.app', ...devices['Pixel 7'] },
});
