export const PROJECT = 'demo-tresure-hunt-6a7b6';
export const FIRESTORE = 'http://127.0.0.1:8080';
export const AUTH = 'http://127.0.0.1:9099';
export const ADMIN = { email: 'admin@e2e.test', password: 'e2e-password-123' };

const DOCS = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents`;
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

/** Read a Firestore document from the emulator, bypassing security rules. */
export async function readDoc(path) {
  const res = await fetch(`${DOCS}/${path}`, { headers: OWNER });
  if (!res.ok) return null;
  return res.json();
}

export async function createDoc(collection, id, fields) {
  const res = await fetch(`${DOCS}/${collection}?documentId=${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: OWNER,
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`createDoc ${collection}/${id}: ${res.status} ${await res.text()}`);
}

/** Set fields on config/public directly in the emulator (bypassing rules), e.g. { openZone: 0 }. */
export async function setPublicConfig(values) {
  const fields = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) }])
  );
  const mask = Object.keys(values).map((k) => `updateMask.fieldPaths=${k}`).join('&');
  const res = await fetch(`${DOCS}/config/public?${mask}`, { method: 'PATCH', headers: OWNER, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(`setPublicConfig: ${res.status} ${await res.text()}`);
}

export async function resetEmulators() {
  await fetch(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
}

export async function createAuthUser(email, password) {
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  if (!res.ok) throw new Error(`signUp: ${res.status} ${await res.text()}`);
  return (await res.json()).localId;
}

/** Move a timestamp field into the past, so a test does not have to wait out the alarm cooldown. */
export async function ageTimestamp(path, field, ms) {
  const fields = { [field]: { timestampValue: new Date(Date.now() - ms).toISOString() } };
  const res = await fetch(`${DOCS}/${path}?updateMask.fieldPaths=${field}`, { method: 'PATCH', headers: OWNER, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(`ageTimestamp ${path}: ${res.status} ${await res.text()}`);
}

/** Minimal valid 1x1 PNG. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

export const photo = (name = 'photo.png') => ({ name, mimeType: 'image/png', buffer: PNG });

/** Log in to the admin panel in the given page. */
export async function adminLogin(page) {
  await page.goto('/admin');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Parolă').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Intră' }).click();
  await page.getByRole('heading', { name: /^Echipe \(/ }).waitFor();
}

/** Register a new team from a fresh page and pick the first name; returns the team code. */
export async function registerTeam(page, name, members = ['Ana', 'Bogdan', 'Cristi', 'Dana']) {
  autoAcceptDialogs(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Înregistrează echipa' }).click();
  await page.getByLabel('Numele echipei').fill(name);
  for (let i = 0; i < members.length; i++) {
    if (i >= 4) await page.getByRole('button', { name: '+ Adaugă membru' }).click();
    await page.getByPlaceholder(`Membrul ${i + 1}`).fill(members[i]);
  }
  await page.getByRole('button', { name: 'Creează echipa' }).click();
  await chooseName(page, members[0]);
  // the code is on the dashboard, or on the waiting page if the game is not open yet
  return (await page.locator('.team-code-inline, .team-code').first().textContent()).trim();
}

export async function joinTeam(page, code) {
  autoAcceptDialogs(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Am deja un cod de echipă' }).click();
  await page.getByLabel('Codul echipei').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Intră' }).click();
}

export async function chooseName(page, name) {
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('heading', { name: /Salut,|Așteptați startul/ }).waitFor();
}

const accepting = new WeakSet();

/** Accept every confirm()/alert() on the page. */
export function autoAcceptDialogs(page) {
  if (accepting.has(page)) return;
  accepting.add(page);
  page.on('dialog', (d) => d.accept());
}
