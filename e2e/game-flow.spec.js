import { test, expect } from '@playwright/test';
import { adminLogin, ageTimestamp, autoAcceptDialogs, chooseName, joinTeam, photo, readDoc, registerTeam, setPublicConfig } from './helpers.js';
import { encodeRomanian } from '../src/lib/utils.js';
import { ALL_TASKS } from '../src/data/zones.js';

const NAMES = ['Metusala', 'Mefiboșet', 'Tubal-Cain', 'Obadia', 'Melhisedec'];
const video = { name: 'video.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(1024) };

// One team plays through the whole game while an organizer configures and reviews.
test.describe.serial('game flow', () => {
  /** @type {import('@playwright/test').Page} */ let team;
  /** @type {import('@playwright/test').Page} */ let admin;
  let teamCtx, adminCtx, code;
  const TEAM_NAME = 'Cei Chemați';

  const section = (title) => admin.locator('section', { has: admin.getByRole('heading', { name: title, exact: true }) });
  const submitted = () => expect(team.getByText(/Proba a fost trimisă/)).toBeVisible();

  async function upload(slot, file) {
    await slot.locator('input[type=file]').setInputFiles(file);
    await expect(slot).toHaveClass(/slot-done/);
  }

  async function qrToken(index) {
    const secret = await readDoc('secret/answers');
    const found = secret.fields.qrTokens.arrayValue.values.find((v) => Number(v.mapValue.fields.index.integerValue) === index);
    return found.mapValue.fields.token.stringValue;
  }

  test.beforeAll(async ({ browser }) => {
    await setPublicConfig({ gameOpen: false, openZone: 0, autoUnlock: true, registrationOpen: true });
    teamCtx = await browser.newContext({ ...test.info().project.use });
    adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    team = await teamCtx.newPage();
    admin = await adminCtx.newPage();
    autoAcceptDialogs(team);
    autoAcceptDialogs(admin);
  });

  test.afterAll(async () => {
    await teamCtx?.close();
    await adminCtx?.close();
  });

  test('the team waits until the organizer opens the game', async () => {
    code = await registerTeam(team, TEAM_NAME, ['Ana', 'Bogdan', 'Cristi', 'Dana', 'Elena']);
    await expect(team.getByRole('heading', { name: 'Așteptați startul' })).toBeVisible();
    await adminLogin(admin);
    await admin.getByRole('button', { name: 'Dă drumul jocului' }).click();
    await expect(team.getByRole('heading', { name: `Salut, ${TEAM_NAME}!` })).toBeVisible();
  });

  test('organizer configures the game', async () => {
    await admin.getByRole('link', { name: 'Setări' }).click();

    const quotes = section('Ce vezi e real: citate');
    await quotes.getByRole('button', { name: 'Salvează' }).click();
    await expect(quotes.getByText('Salvat ✓')).toBeVisible();

    const cipher = section('Cod numeric: cuvinte');
    await cipher.locator('textarea').fill(NAMES.map((n) => `${n} | ${encodeRomanian(n)}`).join('\n'));
    await expect(cipher.locator('tbody tr')).toHaveCount(5);
    await cipher.getByRole('button', { name: 'Salvează' }).click();
    await expect(cipher.getByText('Salvat ✓')).toBeVisible();
    await cipher.getByRole('button', { name: /Alocă câte 5 coduri/ }).click();
    await expect(cipher.getByText('Coduri alocate ✓')).toBeVisible();

    const alarm = section('Alarmele de la ținte');
    for (const n of [1, 2, 3, 4]) {
      await alarm.getByLabel(`Întrebările țintei ${n}`).fill('Prima?\nA doua?\nA treia?\nA patra?');
      await alarm.getByLabel(`Codul țintei ${n}`).fill('3567');
    }
    await alarm.getByRole('button', { name: 'Salvează' }).click();
    await expect(alarm.getByText('Salvat ✓')).toBeVisible();

    const qr = section('Coduri QR');
    await qr.getByRole('button', { name: 'Generează codurile QR' }).click();
    await expect(qr.getByText('Coduri generate ✓')).toBeVisible();

    const targets = section('Pozele de la ținte (se pot încărca oricând)');
    for (const i of [0, 1, 2, 3]) {
      await targets.locator('input[type=file]').nth(i).setInputFiles(photo(`tinta-${i + 1}.png`));
      await expect(targets.locator('img')).toHaveCount(i + 1);
    }

    await qr.getByRole('link', { name: /Printează codurile/ }).click();
    await expect(admin.locator('.qr-print img')).toHaveCount(8);
  });

  test('stage 1: quotes, comic page, Waldo', async () => {
    await team.goto('/proba/memorie');
    const answers = team.locator('textarea');
    await expect(answers).toHaveCount(8);
    for (let i = 0; i < 8; i++) await answers.nth(i).fill('nu e din Biblie');
    await team.getByRole('button', { name: 'Trimite răspunsul ✓' }).click();
    await expect(team.getByText(/Răspuns trimis/)).toBeVisible();

    await team.goto('/proba/comic');
    const slots = team.locator('.slot');
    await expect(slots).toHaveCount(6);
    await expect(slots.nth(1).locator('input[type=file]')).toHaveCount(0); // photos in order
    for (let n = 0; n < 4; n++) await upload(slots.nth(n), photo(`comic-${n + 1}.png`));
    await expect(team.getByRole('button', { name: 'Trimite proba ✓' })).toBeDisabled(); // no story yet
    await team.getByRole('button', { name: /David și Goliat/ }).click();
    await team.getByRole('button', { name: 'Trimite proba ✓' }).click();
    await submitted();

    await team.goto('/proba/waldo');
    await upload(team.locator('.slot'), photo('waldo.png'));
    await team.getByRole('button', { name: 'Trimite proba ✓' }).click();
    await submitted();
  });

  test('stage 1: each cipher code is checked separately', async () => {
    await team.goto('/proba/cifru');
    const cards = team.locator('.cipher-word');
    await expect(cards).toHaveCount(5);

    await cards.nth(0).getByRole('textbox').fill('Greșit');
    await cards.nth(0).getByRole('button', { name: 'Verifică' }).click();
    await expect(cards.nth(0).getByText('Nu este corect. Mai încercați!')).toBeVisible();

    for (let i = 0; i < 5; i++) {
      const shown = (await cards.nth(i).locator('pre.cipher').textContent()).trim();
      await cards.nth(i).getByRole('textbox').fill(NAMES.find((n) => encodeRomanian(n) === shown));
      await cards.nth(i).getByRole('button', { name: 'Verifică' }).click();
      await expect(cards.nth(i).getByText('✓ Descifrat')).toBeVisible();
    }
    await expect(team.getByText(/Toate codurile au fost descifrate/)).toBeVisible();
  });

  test('stage 2 opens by itself and is completed', async () => {
    await team.goto('/proba/snooze');
    const slots = team.locator('.slot');
    await expect(slots).toHaveCount(6);
    await expect(team.getByText('🔒 Încărcați întâi litera anterioară.')).toHaveCount(5);
    for (let n = 0; n < 6; n++) await upload(slots.nth(n), photo(`litera-${n + 1}.png`));
    await team.getByRole('button', { name: 'Trimite proba ✓' }).click();
    await submitted();

    await team.goto('/proba/glasul');
    await upload(team.locator('.slot'), video);
    await team.getByRole('button', { name: 'Trimite proba ✓' }).click();
    await submitted();

    await team.goto('/proba/ceasuri');
    for (let n = 0; n < 4; n++) await upload(team.locator('.slot').nth(n), photo(`candela-${n + 1}.png`));
    await team.getByRole('button', { name: 'Trimite proba ✓' }).click();
    await submitted();
  });

  test('village roles: the navigator gets the map', async ({ browser }) => {
    await admin.goto(`/admin/echipa/${code}`);
    const role = (name) => admin.locator('label.inline', { has: admin.getByText(name, { exact: true }) }).locator('select');
    await role('Ana').selectOption('cautator');
    await role('Bogdan').selectOption('navigator');

    const ctx = await browser.newContext({ ...test.info().project.use, permissions: ['geolocation'], geolocation: { latitude: 45.8029, longitude: 21.9987 } });
    const phone = await ctx.newPage();
    await joinTeam(phone, code);
    await chooseName(phone, 'Bogdan');
    await phone.goto('/zona/cetate');
    await phone.getByRole('link', { name: /Deschide harta/ }).click();
    await expect(phone.locator('.leaflet-container')).toBeVisible();
    await ctx.close();
  });

  test('target alarm: a wrong code blocks the team, the right one unlocks the photo', async () => {
    await team.goto(`/qr/5-${await qrToken(5)}`);
    await expect(team.getByRole('heading', { name: 'Codul 1.1 a fost găsit!' })).toBeVisible();
    await team.goto('/proba/obiective');
    await team.getByRole('button', { name: /ACTIVEAZĂ ALARMA/ }).click();
    const overlay = team.locator('.alarm-overlay');
    const input = overlay.getByLabel('Codul de oprire');
    await input.fill('1111');
    await overlay.getByRole('button', { name: 'Oprește alarma' }).click();
    await expect(overlay.getByText('Cod greșit!')).toBeVisible();
    await expect(overlay.getByRole('button', { name: /Așteptați \d+s/ })).toBeDisabled();

    // reloading does not skip the wait: it is enforced by the rules
    await team.reload();
    await team.getByRole('button', { name: /Deschide alarma/ }).click();
    await input.fill('3567');
    await overlay.getByRole('button', { name: 'Oprește alarma' }).click();
    await expect(overlay.getByText('Echipa a încercat de curând. Mai așteptați puțin.')).toBeVisible();

    await ageTimestamp(`teams/${code}/tries/alarm_0`, 'at', 31_000);
    await overlay.getByRole('button', { name: 'Oprește alarma' }).click();
    await expect(overlay).toHaveCount(0);

    await team.goto(`/qr/1-${await qrToken(1)}`);
    await expect(team.getByRole('heading', { name: 'Codul 1.2 a fost găsit!' })).toBeVisible();
    await team.goto('/proba/obiective');
    await team.locator('.slot input[type=file]').setInputFiles(photo('tinta.png'));
    await expect(team.getByText('✓ Poza de la ținta 1')).toBeVisible();
    await expect(team.locator('.progress-label').first()).toContainText('1/4');
  });

  test('organizer reviews; team sees the result; leaderboard updates', async () => {
    await admin.goto('/admin/verificare');
    const waldo = admin.locator('.review', { hasText: 'Find Waldo' });
    await waldo.getByLabel('Puncte').fill('7');
    await waldo.getByRole('button', { name: '✓ Validează' }).click();
    await expect(waldo).toHaveCount(0);
    await expect(admin.locator('.review', { hasText: 'Cod numeric' }).getByLabel('Puncte')).toHaveAttribute('placeholder', '10');

    await team.goto('/proba/waldo');
    await expect(team.getByText('Probă validată! +7 puncte')).toBeVisible();
    await expect(team.locator('input[type=file]')).toHaveCount(0);

    // 7 for Waldo + 5 for each of the two scanned QR codes
    await admin.goto('/admin/clasament');
    await expect(admin.locator('.leaderboard li', { hasText: TEAM_NAME }).locator('.lb-points')).toHaveText('17');
  });

  test('every page fits the phone width', async () => {
    const pages = ['/', '/zona/biserica', '/zona/bulevard', '/zona/cetate', ...ALL_TASKS.filter((t) => t.id !== 'grup').map((t) => `/proba/${t.id}`)];
    for (const path of pages) {
      await team.goto(path);
      await team.locator('main h1').first().waitFor();
      const { sw, cw } = await team.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(sw, `${path} is ${sw}px wide on a ${cw}px screen`).toBeLessThanOrEqual(cw);
    }
  });
});
