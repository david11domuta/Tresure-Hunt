import { test, expect } from '@playwright/test';
import { adminLogin, autoAcceptDialogs, createDoc, photo, readDoc, registerTeam } from './helpers.js';
import { encodeRomanian } from '../src/lib/utils.js';
import { ALL_TASKS } from '../src/data/zones.js';

// One symbol per category (videos 1–4) + one from the mixed video 5 -> every team gets exactly these 5.
const SYMBOLS = [
  { video: 1, name: 'pisică', count: 3 },
  { video: 2, name: 'ciocan', count: 2 },
  { video: 3, name: 'banană', count: 4 },
  { video: 4, name: 'rachetă', count: 1 },
  { video: 5, name: 'minge', count: 5 },
];
const CIPHER_TABLE = `Metusala    16-7-24-26-22-1-15-1    112
Mefiboșet    16-7-8-11-4-18-23-7-24    118
Tubal-Cain    24-26-4-1-15 · 5-1-11-17    104
Nebucadnețar    17-7-4-26-5-1-6-17-7-25-1-21    137
Maher-Șalal-Haș-Baz    16-1-10-7-21 · 23-1-15-1-15 · 10-1-23 · 4-1-31    180
Obadia    18-4-1-6-11-1    41`;
const CIPHER_NAMES = CIPHER_TABLE.split('\n').map((l) => l.split(/\s{2,}/)[0]);

// One team plays through the special tasks while an organizer configures and reviews.
test.describe.serial('game flow', () => {
  /** @type {import('@playwright/test').Page} */ let team;
  /** @type {import('@playwright/test').Page} */ let admin;
  let teamCtx, adminCtx, code;
  const TEAM_NAME = 'Spărgătorii de Snooze';

  test.beforeAll(async ({ browser }) => {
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

  test('team registers', async () => {
    code = await registerTeam(team, TEAM_NAME, ['Ana', 'Bogdan', 'Cristi', 'Dana', 'Elena']);
  });

  test('organizer configures the game', async () => {
    await adminLogin(admin);
    await expect(admin.getByRole('link', { name: TEAM_NAME })).toBeVisible();
    await admin.getByRole('link', { name: 'Setări' }).click();

    const section = (title) => admin.locator('section', { has: admin.getByRole('heading', { name: title }) });

    const memory = section('Memorie fotografică: simboluri');
    await memory.locator('textarea').fill(SYMBOLS.map((s) => `${s.video}: ${s.name} = ${s.count}`).join('\n'));
    await expect(memory.getByText(/mod: câte un simbol din fiecare categorie .* \+ unul din videoclipul 5/)).toBeVisible();
    await memory.getByRole('button', { name: 'Salvează' }).click();
    await expect(memory.getByText('Salvat ✓')).toBeVisible();
    await memory.getByRole('button', { name: 'Alocă simbolurile echipelor' }).click();
    await expect(memory.getByText('Simboluri alocate ✓')).toBeVisible();
    for (const width of [412, 1280]) {
      await admin.setViewportSize({ width, height: 900 });
      await memory.screenshot({ path: `test-results/screens/memory-settings-${width}.png` });
    }
    await admin.setViewportSize({ width: 412, height: 900 });

    const cipher = section('Cod numeric: cuvinte');
    // Pasted exactly like the organizers' table (name, code, sum)
    await cipher.locator('textarea').fill(CIPHER_TABLE);
    await expect(cipher.locator('tbody tr')).toHaveCount(6);
    await expect(cipher.getByRole('cell', { name: '24-26-4-1-15 · 5-1-11-17' })).toBeVisible();
    await expect(cipher.getByText(/nu corespunde/)).toHaveCount(0);
    await cipher.getByRole('button', { name: 'Salvează' }).click();
    await expect(cipher.getByText('Salvat ✓')).toBeVisible();
    await cipher.getByRole('button', { name: /Alocă câte 5 coduri/ }).click();
    await expect(cipher.getByText('Coduri alocate ✓')).toBeVisible();

    const waldo = section('Find Waldo: fotografia-model');
    await waldo.getByLabel('Fotografia-model cu Waldo').setInputFiles(photo('waldo-model.png'));
    await expect(waldo.locator('img')).toBeVisible();

    const alarm = section('Dezarmează alarma');
    await alarm.getByLabel('Cod de dezarmare (4 cifre)').fill('4815');
    await alarm.getByLabel(/Indiciu afișat/).fill('Cifrele sunt pe statui.');
    await alarm.getByRole('button', { name: 'Salvează' }).click();
    await expect(alarm.getByText('Salvat ✓')).toBeVisible();

    const qr = section('Coduri QR');
    await qr.getByLabel('Indiciu cod #1').fill('Lângă fântână');
    await qr.getByRole('button', { name: 'Salvează indiciile' }).click();
    await expect(qr.getByText('Salvat ✓')).toBeVisible();
    await qr.getByRole('button', { name: 'Generează codurile QR' }).click();
    await expect(qr.getByText('Coduri generate ✓')).toBeVisible();
    await admin.screenshot({ path: 'test-results/screens/admin-settings.png', fullPage: true });

    await qr.getByRole('link', { name: /Printează codurile/ }).click();
    await expect(admin.locator('.qr-print img')).toHaveCount(5);
  });

  test('task page shows the brief: headline, intro and rules', async () => {
    await team.goto('/zona/biserica');
    await expect(team.getByText('Ai ochi de detectiv? Poți găsi personajul ascuns printre zeci de alte personaje?')).toBeVisible();
    // Zone 1 has 4 tasks; the "Video reclamă" task was removed
    await expect(team.locator('.task-card')).toHaveCount(4);
    await expect(team.getByText('Video reclamă')).toHaveCount(0);
    await team.screenshot({ path: 'test-results/screens/zone.png', fullPage: true });
    await team.getByRole('link', { name: /Find Waldo/ }).click();
    await expect(team.getByText('📋 Regulile jocului:')).toBeVisible();
    await expect(team.getByText('Toți participanții trebuie să fie vizibili în fotografie.')).toBeVisible();
    await team.screenshot({ path: 'test-results/screens/task-brief.png', fullPage: true });
  });

  test('upload task: Find Waldo, with the model photo', async () => {
    await team.goto('/proba/waldo');
    await expect(team.getByRole('img', { name: 'Fotografia-model cu Waldo' })).toBeVisible();
    const submit = team.getByRole('button', { name: 'Trimite proba ✓' });
    await expect(submit).toBeDisabled();
    await team.locator('.slot input[type=file]').setInputFiles(photo('waldo.png'));
    await expect(team.locator('.slot img.media')).toBeVisible();
    await submit.click();
    await expect(team.getByText(/Proba a fost trimisă/)).toBeVisible();
  });

  test('comic page: pick a story, then 4–6 photos in order', async () => {
    await team.goto('/proba/comic');
    for (const title of ['Bunul Samaritean', 'Fiul risipitor', 'David și Goliat', 'Daniel în groapa cu lei']) {
      await expect(team.getByRole('button', { name: new RegExp(title) })).toBeVisible();
    }
    // Layout: the story text must use the card's width (regression: a full-width radio squeezed it into one letter per line)
    for (const width of [412, 1280]) {
      await team.setViewportSize({ width, height: 900 });
      const boxes = await team.locator('.story-option').evaluateAll((els) =>
        els.map((el) => ({ card: el.getBoundingClientRect().width, text: el.querySelector(':scope > span').getBoundingClientRect().width, h: el.getBoundingClientRect().height }))
      );
      for (const b of boxes) {
        expect(b.text, `story text width at ${width}px`).toBeGreaterThan(b.card * 0.7);
        expect(b.h, `story card height at ${width}px`).toBeLessThan(400);
      }
      await team.locator('section', { has: team.getByRole('heading', { name: /Alegeți istorisirea/ }) }).screenshot({ path: `test-results/screens/comic-stories-${width}.png` });
    }
    await team.setViewportSize({ width: 412, height: 839 });

    const submit = team.getByRole('button', { name: 'Trimite proba ✓' });
    const slots = team.locator('.slot');
    await expect(slots).toHaveCount(6);
    // Only photo 1 is open at first
    await expect(slots.nth(1).locator('input[type=file]')).toHaveCount(0);
    for (let n = 0; n < 4; n++) {
      await slots.nth(n).locator('input[type=file]').setInputFiles(photo(`comic-${n + 1}.png`));
      await expect(slots.nth(n)).toHaveClass(/slot-done/);
    }
    // 4 photos but no story yet -> still disabled
    await expect(submit).toBeDisabled();
    await expect(team.getByText(/Alegeți istorisirea/).last()).toBeVisible();
    await team.getByRole('button', { name: /David și Goliat/ }).click();
    await expect(team.getByRole('button', { name: /David și Goliat/ })).toHaveAttribute('aria-pressed', 'true');
    await submit.click();
    await expect(team.getByText(/Proba a fost trimisă/)).toBeVisible();
    await team.screenshot({ path: 'test-results/screens/comic.png', fullPage: true });
  });

  test('memory task: answers open right away, one symbol per video, drafts are kept', async () => {
    await team.goto('/proba/memorie');
    await expect(team.getByRole('button', { name: /Descarcă videoclipurile/ })).toHaveCount(0); // no videos in the app
    const inputs = team.locator('.count-row input');
    await expect(inputs).toHaveCount(5);
    for (const s of SYMBOLS) await expect(team.getByText(`Videoclipul ${s.video}`)).toBeVisible();

    // Draft after the first video survives a reload
    await team.getByLabel(`Număr ${SYMBOLS[0].name}`).fill(String(SYMBOLS[0].count));
    await team.getByLabel(`Număr ${SYMBOLS[0].name}`).blur();
    await expect(team.getByText('Salvat ✓')).toBeVisible();
    await team.reload();
    await expect(team.getByLabel(`Număr ${SYMBOLS[0].name}`)).toHaveValue(String(SYMBOLS[0].count));

    const submit = team.getByRole('button', { name: 'Trimite răspunsul ✓' });
    await expect(submit).toBeDisabled();
    for (const s of SYMBOLS.slice(1)) await team.getByLabel(`Număr ${s.name}`).fill(String(s.video === 5 ? s.count + 1 : s.count));
    await submit.click();
    await expect(team.getByText(/Răspuns trimis/)).toBeVisible();
    await team.screenshot({ path: 'test-results/screens/memory.png', fullPage: true });
  });

  test('cipher task: 5 codes, no decoding hints, each checked separately', async () => {
    await team.goto('/proba/cifru');
    const cards = team.locator('.cipher-word');
    await expect(cards).toHaveCount(5);
    await expect(team.getByText(/A=1|alfabet/i)).toHaveCount(0);
    await team.screenshot({ path: 'test-results/screens/cipher.png', fullPage: true });

    // Wrong answer on the first code
    await cards.nth(0).getByRole('textbox').fill('Matusalem');
    await cards.nth(0).getByRole('button', { name: 'Verifică' }).click();
    await expect(cards.nth(0).getByText('Nu este corect. Mai încercați!')).toBeVisible();

    // Correct answers, typed loosely (lowercase, no diacritics, spaces instead of hyphens)
    for (let i = 0; i < 5; i++) {
      const code = (await cards.nth(i).locator('pre.cipher').textContent()).trim();
      const name = CIPHER_NAMES.find((n) => encodeRomanian(n) === code);
      expect(name, `known name for code ${code}`).toBeTruthy();
      const loose = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/-/g, ' ');
      await cards.nth(i).getByRole('textbox').fill(loose);
      await cards.nth(i).getByRole('button', { name: 'Verifică' }).click();
      await expect(cards.nth(i).getByText('✓ Descifrat')).toBeVisible();
    }
    await expect(team.getByText(/Toate codurile au fost descifrate/)).toBeVisible();
  });

  test('organizer opens zones for all teams at once', async () => {
    await team.goto('/');
    await expect(team.getByRole('link', { name: /Cetate – până la Obelisc/ })).toHaveCount(0);
    await admin.goto('/admin');
    const control = admin.locator('.zone-control');
    await control.locator('.zone-step-card', { hasText: 'Cetate' }).getByRole('button', { name: 'Deschide pentru toți' }).click();
    await expect(control.locator('.zone-step-card', { hasText: 'Cetate' })).toContainText('Deschisă');
    await expect(control.locator('.zone-step-card', { hasText: 'Bulevard' })).toContainText('Deschisă');
    await admin.screenshot({ path: 'test-results/screens/admin-overview.png', fullPage: true });
    await expect(team.getByRole('link', { name: /Cetate – până la Obelisc/ })).toBeVisible();
    await expect(team.getByRole('link', { name: /Bulevard \+ Parc/ })).toBeVisible();
  });

  test('S N O O Z E letters unlock in order', async () => {
    await team.goto('/proba/snooze');
    const pickers = team.getByRole('button', { name: /Fă o poză/ });
    await expect(pickers).toHaveCount(1); // only "S" is open
    await expect(team.getByText('🔒 Încărcați întâi litera anterioară.')).toHaveCount(5);
    await team.locator('input[type=file]').first().setInputFiles(photo('s.png'));
    await expect(team.getByText('🔒 Încărcați întâi litera anterioară.')).toHaveCount(4);
  });

  test('alarm task: wrong code keeps ringing, right code disarms', async () => {
    await team.goto('/proba/alarma');
    await team.getByRole('button', { name: /ACTIVEAZĂ ALARMA/ }).click();
    const overlay = team.locator('.alarm-overlay');
    await expect(overlay).toBeVisible();
    await expect(overlay.getByText('Cifrele sunt pe statui.')).toBeVisible();
    await team.screenshot({ path: 'test-results/screens/alarm.png' });
    const key = (k) => overlay.getByRole('button', { name: k, exact: true });
    for (const d of '1234') await key(d).click();
    await key('OK').click();
    await expect(overlay.getByText('Cod greșit!')).toBeVisible();
    for (const d of '4815') await key(d).click();
    await key('OK').click();
    await expect(team.getByRole('heading', { name: 'Alarmă dezarmată!' })).toBeVisible();
    await expect(team.locator('.mono', { hasText: '4815' })).toBeVisible();
  });

  test('QR code: link from the phone camera registers the scan', async () => {
    const secret = await readDoc('secret/answers');
    const tokens = secret.fields.qrTokens.arrayValue.values.map((v) => ({
      index: Number(v.mapValue.fields.index.integerValue),
      token: v.mapValue.fields.token.stringValue,
    }));
    const first = tokens.find((t) => t.index === 1);
    await team.goto(`/qr/1-${first.token}`);
    await expect(team.getByRole('heading', { name: 'Codul #1 a fost găsit!' })).toBeVisible();
    await team.goto(`/qr/1-${first.token}`);
    await expect(team.getByText('Codul #1 era deja scanat de echipa voastră.')).toBeVisible();
    await team.goto('/qr/2-fakeTokenNotReal123');
    await expect(team.getByText('Acesta nu este un cod QR valid al jocului.')).toBeVisible();

    await team.goto('/proba/qr');
    await expect(team.getByText('Lângă fântână')).toBeVisible();
    await expect(team.locator('.progress-label').first()).toContainText('1/5');
    await team.screenshot({ path: 'test-results/screens/qr.png', fullPage: true });
  });

  test('organizer reviews; team sees the result; leaderboard updates', async () => {
    // A submission of the removed "Video reclamă" task, as it may still exist in production: kept, but ignored.
    await createDoc(`teams/${code}/submissions`, 'reclama', {
      taskId: { stringValue: 'reclama' },
      zoneId: { stringValue: 'biserica' },
      status: { stringValue: 'approved' },
      points: { integerValue: '50' },
    });
    await admin.goto('/admin/verificare');
    const waldo = admin.locator('.review', { hasText: 'Find Waldo' });
    await expect(waldo).toBeVisible();
    await waldo.getByLabel('Puncte').fill('7');
    await waldo.getByLabel('Mesaj pentru echipă').fill('Bravo!');
    await waldo.getByRole('button', { name: '✓ Validează' }).click();
    await expect(waldo).toHaveCount(0); // leaves the "submitted" queue

    // Memory: 4 of 5 counts right (video 5 is off by one) -> 8 points suggested
    const memory = admin.locator('.review', { hasText: 'Memorie fotografică' });
    await expect(memory.locator('table tbody tr')).toHaveCount(5);
    await expect(memory.getByText('❌ +1')).toBeVisible();
    await expect(memory.getByLabel('Puncte')).toHaveAttribute('placeholder', '8');
    await memory.getByRole('button', { name: '✕ De refăcut' }).click();

    // Cipher: organizers see the hidden names next to the team's answers; 5 × 2 points suggested
    const cipher = admin.locator('.review', { hasText: 'Cod numeric' });
    await expect(cipher.locator('table tbody tr')).toHaveCount(5);
    await expect(cipher.getByText('✅')).toHaveCount(5);
    await expect(cipher.getByLabel('Puncte')).toHaveAttribute('placeholder', '10');

    // Comic: chosen story is shown
    await expect(admin.locator('.review', { hasText: 'Comic Page' }).getByText('David și Goliat')).toBeVisible();
    await admin.screenshot({ path: 'test-results/screens/admin-review.png', fullPage: true });

    await team.goto('/proba/waldo');
    await expect(team.getByText('Probă validată! +7 puncte')).toBeVisible();
    await expect(team.locator('input[type=file]')).toHaveCount(0); // frozen after approval

    await admin.goto('/admin/clasament');
    await expect(admin.locator('.leaderboard li', { hasText: TEAM_NAME }).locator('.lb-points')).toHaveText('7'); // not 57
    await expect(admin.locator('.leaderboard li', { hasText: TEAM_NAME })).toContainText(`/${ALL_TASKS.length} probe`);
    expect(ALL_TASKS.length).toBe(14);

    // The old submission stays in the database and never shows up for review
    expect((await readDoc(`teams/${code}/submissions/reclama`))?.fields?.status?.stringValue).toBe('approved');
    await admin.goto('/admin/verificare');
    await admin.locator('select').first().selectOption('all');
    await expect(admin.locator('.review', { hasText: 'Find Waldo' })).toBeVisible();
    await expect(admin.locator('.review', { hasText: 'Video reclamă' })).toHaveCount(0);
  });

  test('every page fits the phone width (no sideways scrolling)', async () => {
    const pages = ['/', '/zona/biserica', '/zona/bulevard', '/zona/cetate', ...ALL_TASKS.map((t) => `/proba/${t.id}`)];
    for (const path of pages) {
      await team.goto(path);
      await team.locator('main h1').first().waitFor();
      const { sw, cw } = await team.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(sw, `${path} is ${sw}px wide on a ${cw}px screen`).toBeLessThanOrEqual(cw);
    }
  });
});
