import { test, expect } from '@playwright/test';
import { photo, registerTeam } from '../e2e/helpers.js';

test('live site: register a team and upload a photo', async ({ page }) => {
  await registerTeam(page, 'TEST smoke – ștergeți');
  test.skip(await page.getByRole('heading', { name: 'Așteptați startul' }).isVisible(), 'game is closed: the upload was not checked');
  await page.goto('/proba/waldo');
  await page.locator('.slot input[type=file]').setInputFiles(photo('smoke.png'));
  // The preview only appears after Storage accepted the upload and Firestore saved the submission.
  await expect(page.locator('.slot img.media')).toBeVisible();
  await expect(page.getByText(/Acces refuzat/)).toHaveCount(0);
});
