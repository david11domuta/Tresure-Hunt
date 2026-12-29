import { test, expect } from '@playwright/test';
import { autoAcceptDialogs, chooseName, joinTeam, registerTeam, setPublicConfig } from './helpers.js';

// Other spec files change the settings; these tests expect an open game in its default state.
test.beforeEach(async () => {
  await setPublicConfig({ gameOpen: true, openZone: 0, autoUnlock: true, registrationOpen: true });
});

test('a team registers and a second phone joins and picks another name', async ({ page, browser }) => {
  const code = await registerTeam(page, 'Cei Treji');
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  // stage 1 open, stages 2 and 3 locked
  await expect(page.getByRole('link', { name: /House of Joy/ })).toBeVisible();
  await expect(page.locator('.zone-card.locked')).toHaveCount(2);

  const ctx2 = await browser.newContext({ ...test.info().project.use });
  const phone2 = await ctx2.newPage();
  await joinTeam(phone2, code);
  await expect(phone2.getByRole('button', { name: /^Ana/ })).toBeDisabled();
  await chooseName(phone2, 'Bogdan');
  await expect(phone2.getByRole('heading', { name: 'Salut, Cei Treji!' })).toBeVisible();
  await ctx2.close();
});

test('team form allows 4 to 10 members', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Înregistrează echipa' }).click();
  await page.getByLabel('Numele echipei').fill('Prea Mici');
  for (const n of [1, 2, 3]) await page.getByPlaceholder(`Membrul ${n}`).fill(`M${n}`);
  const create = page.getByRole('button', { name: 'Creează echipa' });
  await expect(create).toBeDisabled();
  await page.getByPlaceholder('Membrul 4').fill('M4');
  await expect(create).toBeEnabled();
  const add = page.getByRole('button', { name: '+ Adaugă membru' });
  for (let i = 4; i < 10; i++) await add.click();
  await expect(add).toHaveCount(0);
});

test('unknown team code shows an error', async ({ page }) => {
  await joinTeam(page, 'ZZZZZZ');
  await expect(page.getByText('Nu există nicio echipă cu acest cod.')).toBeVisible();
});

test('a phone can disconnect and rejoin with the same name', async ({ page }) => {
  autoAcceptDialogs(page);
  const code = await registerTeam(page, 'Reconectare');
  await page.locator('.team-pill').click();
  await page.getByRole('button', { name: 'Deconectează telefonul' }).click();
  await expect(page.getByRole('button', { name: 'Am deja un cod de echipă' })).toBeVisible();
  await joinTeam(page, code);
  await expect(page.getByRole('heading', { name: 'Salut, Reconectare!' })).toBeVisible();
  await expect(page.locator('.team-pill')).toContainText('Ana');
});

test('closed registration hides the register button', async ({ page }) => {
  await setPublicConfig({ registrationOpen: false });
  await page.goto('/');
  await expect(page.getByText('Înregistrarea echipelor noi este închisă.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Înregistrează echipa' })).toHaveCount(0);
});
