// Load test against the local emulators: npm run test:stress
// Options: TEAMS=20 MEMBERS=10 STEPS=40 PHOTO_KB=500
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayUnion, collectionGroup, doc, getDoc, onSnapshot, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';

const TEAMS = Number(process.env.TEAMS) || 20;
const MEMBERS = Math.min(10, Math.max(4, Number(process.env.MEMBERS) || 10));
const STEPS = Number(process.env.STEPS) || 40;
const PHOTO = new Uint8Array((Number(process.env.PHOTO_KB) || 500) * 1024);

const env = await initializeTestEnvironment({
  projectId: 'demo-tresure-hunt-6a7b6',
  firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
});
await env.clearFirestore();
await env.clearStorage();
await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'admins', 'boss'), { name: 'boss' }));

const stats = {};
const errors = [];

async function timed(label, fn) {
  const s = (stats[label] ??= { times: [], failed: 0 });
  const start = performance.now();
  try {
    await fn();
    s.times.push(performance.now() - start);
    return true;
  } catch (err) {
    s.failed++;
    errors.push(`${label}: ${err.code || err.message}`);
    return false;
  }
}

const teams = Array.from({ length: TEAMS }, (_, t) => ({
  code: `T${String(t).padStart(5, '0')}`,
  phones: Array.from({ length: MEMBERS }, (_, m) => {
    const uid = `t${t}m${m}`;
    const ctx = env.authenticatedContext(uid);
    return { uid, index: m, db: ctx.firestore(), storage: ctx.storage() };
  }),
}));
const everyPhone = (fn) => Promise.all(teams.flatMap((t) => t.phones.map((p) => fn(t, p))));

// admin panel open during the whole game
const admin = env.authenticatedContext('boss').firestore();
let adminUpdates = 0;
const unsubs = ['positions', 'submissions'].map((name) =>
  onSnapshot(collectionGroup(admin, name), () => adminUpdates++, (err) => errors.push(`admin ${name}: ${err.code}`))
);

const started = performance.now();

await Promise.all(
  teams.map(({ code, phones: [p] }) =>
    timed('register', () => {
      const b = writeBatch(p.db);
      b.set(doc(p.db, 'teams', code), {
        name: `Echipa ${code}`,
        members: Array.from({ length: MEMBERS }, (_, i) => `M${i}`),
        memberUids: [p.uid],
        unlockedZone: 0,
        symbols: [],
        createdAt: serverTimestamp(),
        createdBy: p.uid,
      });
      b.set(doc(p.db, 'users', p.uid), { teamId: code, joinedAt: serverTimestamp() });
      return b.commit();
    })
  )
);

await everyPhone((t, p) => {
  if (p.index === 0) return;
  return timed('join', () => {
    const b = writeBatch(p.db);
    b.update(doc(p.db, 'teams', t.code), { memberUids: arrayUnion(p.uid) });
    b.set(doc(p.db, 'users', p.uid), { teamId: t.code, joinedAt: serverTimestamp() });
    return b.commit();
  });
});

await everyPhone((t, p) =>
  timed('claim name', () => {
    const b = writeBatch(p.db);
    b.set(doc(p.db, 'teams', t.code, 'claims', String(p.index)), { uid: p.uid });
    b.set(doc(p.db, 'teams', t.code, 'devices', p.uid), { index: p.index });
    return b.commit();
  })
);

for (const t of teams) {
  for (const p of t.phones) {
    unsubs.push(onSnapshot(doc(p.db, 'teams', t.code), () => {}, (err) => errors.push(`listen team: ${err.code}`)));
  }
}

// walking: every phone sends a position, the first one in each team also clears fog
for (let step = 0; step < STEPS; step++) {
  await everyPhone(async (t, p) => {
    const lat = 45.8 + step * 0.0001;
    const lng = 21.99 + p.index * 0.00001;
    await timed('position', () => setDoc(doc(p.db, 'teams', t.code, 'positions', p.uid), { lat, lng, name: `M${p.index}`, updatedAt: serverTimestamp() }));
    if (p.index === 0) await timed('trail', () => setDoc(doc(p.db, 'teams', t.code, 'trail', `${lat.toFixed(4)}_${lng.toFixed(4)}`), { lat, lng }));
  });
}

// every phone uploads a photo at the same moment
await everyPhone((t, p) =>
  timed('upload', () => uploadBytes(ref(p.storage, `teams/${t.code}/sfat/${p.uid}.jpg`), PHOTO, { contentType: 'image/jpeg' }))
);

// all phones in a team write the same submission at once; no file may be lost
await everyPhone((t, p) =>
  timed('submission', () =>
    setDoc(doc(p.db, 'teams', t.code, 'submissions', 'comic'), { status: 'in_progress', files: { [`p${p.index}`]: { url: 'x' } } }, { merge: true })
  )
);
for (const t of teams) {
  const snap = await getDoc(doc(t.phones[0].db, 'teams', t.code, 'submissions', 'comic'));
  const saved = Object.keys(snap.data()?.files || {}).length;
  if (saved !== MEMBERS) errors.push(`${t.code}: ${saved}/${MEMBERS} files kept in submission`);
}

// race: every team member tries to join a 4-name team on the same name
const race = { code: 'RACE01', phones: teams[0].phones };
await env.withSecurityRulesDisabled((ctx) =>
  setDoc(doc(ctx.firestore(), 'teams', race.code), { members: ['A', 'B', 'C', 'D'], memberUids: race.phones.map((p) => p.uid) })
);
const results = await Promise.allSettled(
  race.phones.map((p) => {
    const b = writeBatch(p.db);
    b.set(doc(p.db, 'teams', race.code, 'claims', '0'), { uid: p.uid });
    b.set(doc(p.db, 'teams', race.code, 'devices', p.uid), { index: 0 });
    return b.commit();
  })
);
const winners = results.filter((r) => r.status === 'fulfilled').length;
if (winners !== 1) errors.push(`race: ${winners} phones got the same name`);

const seconds = (performance.now() - started) / 1000;
unsubs.forEach((u) => u());

const pct = (list, p) => Math.round([...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * p)] || 0);
console.log(`\n${TEAMS} teams x ${MEMBERS} phones, ${seconds.toFixed(1)} s, ${adminUpdates} admin updates`);
console.table(
  Object.fromEntries(
    Object.entries(stats).map(([k, s]) => [k, { ok: s.times.length, failed: s.failed, 'p50 ms': pct(s.times, 0.5), 'p95 ms': pct(s.times, 0.95), 'max ms': pct(s.times, 1) }])
  )
);
console.log(errors.length ? `${errors.length} errors, first 20:\n${errors.slice(0, 20).join('\n')}` : 'no errors');

await env.cleanup();
process.exit(errors.length ? 1 : 0);
