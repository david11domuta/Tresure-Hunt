import { test, expect } from '@playwright/test';
import { adminLogin } from './helpers.js';

// Regression: the settings page must load on repeat visits, when the data already sits in the local cache.
test('settings page loads on first visit, after reload and after navigating away', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await adminLogin(page);

  await page.getByRole('link', { name: 'Setări' }).click();
  await expect(page.getByRole('heading', { name: 'Setări joc' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Setări joc' })).toBeVisible();

  await page.getByRole('link', { name: 'Echipe' }).click();
  await page.getByRole('link', { name: 'Setări' }).click();
  await expect(page.getByRole('heading', { name: 'Setări joc' })).toBeVisible();

  // A saved value is shown again after a reload.
  const general = page.locator('section', { has: page.getByRole('heading', { name: 'General' }) });
  await general.getByLabel(/Anunț afișat/).fill('Test anunț');
  await general.getByRole('button', { name: 'Salvează' }).click();
  await expect(general.getByText('Salvat ✓')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Anunț afișat/)).toHaveValue('Test anunț');
  await ctx.close();
});
