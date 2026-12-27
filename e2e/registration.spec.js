import { test, expect } from '@playwright/test';
import { autoAcceptDialogs, photo, registerTeam, setPublicConfig } from './helpers.js';

// Other spec files may open zones for everyone; these tests expect the default state.
test.beforeEach(async () => {
  await setPublicConfig({ openZone: 0, autoUnlock: true });
});

test('a team registers and a second phone joins with the code', async ({ page, browser }) => {
  const code = await registerTeam(page, 'Cei Treji');
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  // Zone 1 open, zones 2 and 3 locked
  await expect(page.getByRole('link', { name: /Biserica Cetatea/ })).toBeVisible();
  await expect(page.getByText('Se deschide după ce terminați zona 1 sau când o deschid organizatorii.')).toBeVisible();
  await expect(page.getByText('Se deschide după ce terminați zona 2 sau când o deschid organizatorii.')).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/dashboard.png', fullPage: true });

  // Second device
  const ctx2 = await browser.newContext({ ...test.info().project.use });
  const phone2 = await ctx2.newPage();
  await phone2.goto('/');
  await phone2.getByRole('button', { name: 'Am deja un cod de echipă' }).click();
  await phone2.getByLabel('Codul echipei').fill(code.toLowerCase());
  await phone2.getByRole('button', { name: 'Intră' }).click();
  await expect(phone2.getByRole('heading', { name: 'Salut, Cei Treji!' })).toBeVisible();
  await ctx2.close();
});

// Regression: live listeners must work right after registering, without a page reload.
test('fresh team sees live updates without reloading', async ({ page }) => {
  await registerTeam(page, 'Fără Reload');
  await page.getByRole('link', { name: /Biserica Cetatea/ }).click();
  await page.getByRole('link', { name: /Find Waldo/ }).click();
  await page.locator('input[type=file]').setInputFiles(photo('waldo.png'));
  await page.getByRole('button', { name: 'Trimite proba ✓' }).click();
  await expect(page.getByText(/Proba a fost trimisă/)).toBeVisible();
  await page.getByRole('link', { name: /← Biserica Cetatea/ }).click();
  await expect(page.locator('.task-card', { hasText: 'Find Waldo' }).getByText('Trimisă')).toBeVisible();
});

test('team form enforces 4–6 members', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Înregistrează echipa' }).click();
  await page.screenshot({ path: 'test-results/screens/register.png', fullPage: true });
  await page.getByLabel('Numele echipei').fill('Prea Mici');
  await page.getByPlaceholder('Membrul 1').fill('A');
  await page.getByPlaceholder('Membrul 2').fill('B');
  await page.getByPlaceholder('Membrul 3').fill('C');
  const create = page.getByRole('button', { name: 'Creează echipa' });
  await expect(create).toBeDisabled();
  await page.getByPlaceholder('Membrul 4').fill('D');
  await expect(create).toBeEnabled();
  await page.getByRole('button', { name: '+ Adaugă membru' }).click();
  await page.getByRole('button', { name: '+ Adaugă membru' }).click();
  await expect(page.getByRole('button', { name: '+ Adaugă membru' })).toHaveCount(0); // max 6
});

test('unknown team code shows an error', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Am deja un cod de echipă' }).click();
  await page.getByLabel('Codul echipei').fill('ZZZZZZ');
  await page.getByRole('button', { name: 'Intră' }).click();
  await expect(page.getByText('Nu există nicio echipă cu acest cod.')).toBeVisible();
});

test('a phone can disconnect and rejoin', async ({ page }) => {
  autoAcceptDialogs(page);
  const code = await registerTeam(page, 'Reconectare');
  await page.locator('.team-pill').click();
  await page.getByRole('button', { name: 'Deconectează telefonul' }).click();
  await expect(page.getByRole('button', { name: 'Am deja un cod de echipă' })).toBeVisible();
  await page.getByRole('button', { name: 'Am deja un cod de echipă' }).click();
  await page.getByLabel('Codul echipei').fill(code);
  await page.getByRole('button', { name: 'Intră' }).click();
  await expect(page.getByRole('heading', { name: 'Salut, Reconectare!' })).toBeVisible();
});
