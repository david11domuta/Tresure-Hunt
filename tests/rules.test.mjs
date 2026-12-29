// Run with: npm run test:rules
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';

const TEAM = 'ABC234';
let env;

const db = (uid) => env.authenticatedContext(uid).firestore();
const seed = (fn) => env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
const at = (fs, ...path) => doc(fs, 'teams', TEAM, ...path);
const names = (n) => Array.from({ length: n }, (_, i) => `M${i}`);
const team = (uid, members = 4) => ({
  name: 'Cei Treji',
  members: names(members),
  memberUids: [uid],
  unlockedZone: 0,
  symbols: [],
  createdAt: serverTimestamp(),
  createdBy: uid,
});

function claim(uid, index) {
  const fs = db(uid);
  const b = writeBatch(fs);
  b.set(at(fs, 'claims', String(index)), { uid });
  b.set(at(fs, 'devices', uid), { index });
  return b.commit();
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tresure-hunt-6a7b6',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});

after(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
});

const seedTeam = () =>
  seed(async (fs) => {
    await setDoc(at(fs), { ...team('alice'), memberUids: ['alice', 'bob'], createdAt: new Date() });
    await setDoc(doc(fs, 'admins', 'boss'), { name: 'boss' });
    await setDoc(doc(fs, 'secret', 'answers'), { alarmCodes: { alarm_0: '3567' }, cipherAnswers: { '1_2': 'ABEL' } });
    await setDoc(doc(fs, 'qrCodes', 'tokenAAAA1111'), { index: 1 });
  });

describe('registration and joining', () => {
  test('4 to 10 members', async () => {
    await assertFails(setDoc(at(db('a')), team('a', 3)));
    await assertFails(setDoc(at(db('a')), team('a', 11)));
    await assertSucceeds(setDoc(at(db('a')), team('a', 10)));
  });

  test('closed registration', async () => {
    await seed((fs) => setDoc(doc(fs, 'config', 'public'), { registrationOpen: false }));
    await assertFails(setDoc(at(db('a')), team('a')));
  });

  test('a device can only add itself', async () => {
    await seedTeam();
    await assertFails(updateDoc(at(db('carol')), { memberUids: arrayUnion('dan') }));
    await assertSucceeds(updateDoc(at(db('carol')), { memberUids: arrayUnion('carol') }));
  });

  test('at most 30 devices per team', async () => {
    await seedTeam();
    await seed((fs) => updateDoc(at(fs), { memberUids: names(30) }));
    await assertFails(updateDoc(at(db('late')), { memberUids: arrayUnion('late') }));
  });

  test('a team cannot change its own stage, roles or order', async () => {
    await seedTeam();
    for (const data of [{ openStage: 2 }, { roles: { 0: 'navigator' } }, { targetOrder: [3, 2, 1, 0] }]) {
      await assertFails(updateDoc(at(db('alice')), data));
      await assertSucceeds(updateDoc(at(db('boss')), data));
    }
  });
});

describe('one phone per name', () => {
  beforeEach(seedTeam);

  test('a name is taken once and a phone holds one name', async () => {
    await assertSucceeds(claim('alice', 0));
    await assertFails(claim('bob', 0));
    await assertFails(claim('alice', 1));
    await assertSucceeds(claim('bob', 1));
  });

  test('no name outside the team list, no outsiders', async () => {
    await assertFails(claim('alice', 4));
    await assertFails(claim('mallory', 0));
  });

  test('claim without the device document is rejected', async () => {
    await assertFails(setDoc(at(db('alice'), 'claims', '0'), { uid: 'alice' }));
  });
});

describe('submissions and answers', () => {
  beforeEach(seedTeam);

  test('a team cannot approve itself or give points', async () => {
    const sub = at(db('alice'), 'submissions', 'waldo');
    await assertFails(setDoc(sub, { status: 'approved' }));
    await assertFails(setDoc(sub, { status: 'submitted', points: 100 }));
    await assertSucceeds(setDoc(sub, { status: 'submitted' }));
  });

  test('approved work is frozen', async () => {
    await seed((fs) => setDoc(at(fs, 'submissions', 'waldo'), { status: 'approved', points: 5 }));
    await assertFails(updateDoc(at(db('alice'), 'submissions', 'waldo'), { status: 'in_progress' }));
  });

  test('cipher answer', async () => {
    const check = at(db('alice'), 'checks', 'cipher_1_2');
    await assertFails(setDoc(check, { key: '1_2', text: 'CAIN' }));
    await assertSucceeds(setDoc(check, { key: '1_2', text: 'ABEL' }));
  });

  test('secrets stay hidden', async () => {
    await assertFails(getDoc(doc(db('alice'), 'secret', 'answers')));
    await assertFails(getDoc(doc(db('alice'), 'qrCodes', 'tokenAAAA1111')));
    await assertFails(getDocs(collection(db('alice'), 'teams')));
  });

  test('QR scan needs a real token and the right index', async () => {
    await assertFails(setDoc(at(db('alice'), 'qr', 'fakeToken999'), { index: 1 }));
    await assertFails(setDoc(at(db('alice'), 'qr', 'tokenAAAA1111'), { index: 2 }));
    await assertSucceeds(setDoc(at(db('alice'), 'qr', 'tokenAAAA1111'), { index: 1 }));
  });
});

describe('alarm', () => {
  beforeEach(seedTeam);
  const attempt = (uid, code) => setDoc(at(db(uid), 'tries', 'alarm_0'), { code, at: serverTimestamp() });
  const check = (uid, code) => setDoc(at(db(uid), 'checks', 'alarm_0'), { code, checkedAt: serverTimestamp(), by: uid });
  const photo = () => setDoc(at(db('alice'), 'submissions', 'obiective'), { status: 'in_progress', files: { o1: { url: 'x' } } }, { merge: true });
  const age = () => seed((fs) => updateDoc(at(fs, 'tries', 'alarm_0'), { at: new Date(Date.now() - 31000) }));

  test('a code is checked only after it was registered as a try', async () => {
    await assertFails(check('alice', '3567'));
    await assertSucceeds(attempt('alice', '3567'));
    await assertSucceeds(check('alice', '3567'));
  });

  test('a different code only after 30 seconds, for the whole team', async () => {
    await assertSucceeds(attempt('alice', '0000'));
    await assertFails(check('alice', '0000'));
    await assertFails(attempt('bob', '3567'));
    await assertFails(check('bob', '3567'));
    await assertSucceeds(attempt('bob', '0000'));
    await age();
    await assertSucceeds(attempt('bob', '3567'));
    await assertSucceeds(check('bob', '3567'));
  });

  test('the try cannot be backdated or deleted', async () => {
    await assertFails(setDoc(at(db('alice'), 'tries', 'alarm_0'), { code: '0000', at: new Date(0) }));
    await assertSucceeds(attempt('alice', '0000'));
    await assertFails(deleteDoc(at(db('alice'), 'tries', 'alarm_0')));
  });

  test('start and stop times are written once', async () => {
    const start = at(db('alice'), 'starts', 'alarm_0');
    await assertFails(setDoc(start, { at: new Date(0) }));
    await assertSucceeds(setDoc(start, { at: serverTimestamp() }));
    await assertFails(setDoc(start, { at: serverTimestamp() }));
    await assertFails(deleteDoc(start));
    await attempt('alice', '3567');
    await assertSucceeds(check('alice', '3567'));
    await assertFails(check('alice', '3567'));
  });

  test('no target photo before the alarm is stopped', async () => {
    await assertFails(photo());
    await attempt('alice', '3567');
    await check('alice', '3567');
    await assertSucceeds(photo());
    await assertFails(updateDoc(at(db('alice'), 'submissions', 'obiective'), { 'files.o2': { url: 'x' } }));
  });

  test('outsiders cannot try codes', async () => {
    await assertFails(attempt('mallory', '3567'));
  });
});

describe('map', () => {
  beforeEach(seedTeam);

  test('positions: written by the owner, read only by admins', async () => {
    const data = { lat: 45.8, lng: 21.99, name: 'M0', updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(at(db('alice'), 'positions', 'alice'), data));
    await assertFails(setDoc(at(db('alice'), 'positions', 'bob'), data));
    await assertFails(getDoc(at(db('bob'), 'positions', 'alice')));
    await assertSucceeds(getDoc(at(db('boss'), 'positions', 'alice')));
  });

  test('trail: shared inside the team only', async () => {
    await assertSucceeds(setDoc(at(db('alice'), 'trail', 'c1'), { lat: 45.8, lng: 21.99 }));
    await assertSucceeds(getDocs(collection(db('bob'), 'teams', TEAM, 'trail')));
    await assertFails(getDocs(collection(db('mallory'), 'teams', TEAM, 'trail')));
    await assertFails(setDoc(at(db('alice'), 'trail', 'c2'), { lat: 1, lng: 1, extra: true }));
  });
});

describe('storage', () => {
  beforeEach(seedTeam);
  const up = (uid, path, contentType) =>
    uploadBytes(ref(env.authenticatedContext(uid).storage(), path), new Uint8Array([1]), { contentType });

  test('only members, only photos and videos', async () => {
    await assertSucceeds(up('alice', `teams/${TEAM}/waldo/a.jpg`, 'image/jpeg'));
    await assertSucceeds(up('alice', `teams/${TEAM}/glasul/a.mp4`, 'video/mp4'));
    await assertFails(up('mallory', `teams/${TEAM}/waldo/b.jpg`, 'image/jpeg'));
    await assertFails(up('alice', `teams/${TEAM}/waldo/c.html`, 'text/html'));
    await assertFails(up('alice', 'public/x.jpg', 'image/jpeg'));
  });
});
