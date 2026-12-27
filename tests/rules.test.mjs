// Security-rules tests. Run with:  npm run test:rules
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  arrayUnion,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ref, uploadBytes, getBytes } from 'firebase/storage';

let env;

const TEAM = 'ABC234';
const validTeam = (uid) => ({
  name: 'Cei Treji',
  members: ['Ana', 'Bogdan', 'Cristi', 'Dana'],
  memberUids: [uid],
  unlockedZone: 0,
  symbols: [],
  createdAt: serverTimestamp(),
  createdBy: uid,
});

const db = (uid, token = {}) => env.authenticatedContext(uid, token).firestore();
const anonDb = () => env.unauthenticatedContext().firestore();

async function seed(fn) {
  await env.withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore(), ctx));
}

async function seedTeam() {
  await seed(async (fs) => {
    await setDoc(doc(fs, 'teams', TEAM), { ...validTeam('alice'), createdAt: new Date() });
    await setDoc(doc(fs, 'users', 'alice'), { teamId: TEAM });
    await setDoc(doc(fs, 'admins', 'boss'), { email: 'boss@example.com' });
    await setDoc(doc(fs, 'secret', 'answers'), {
      alarmCode: '4815',
      cipherAnswers: { '16_7_24_26_22_1_15_1': 'METUSALA', '24_26_4_1_15_5_1_11_17': 'TUBALCAIN' },
    });
    await setDoc(doc(fs, 'qrCodes', 'tokenAAAA1111'), { index: 1 });
  });
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-break-the-snooze',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});

after(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
});

describe('team registration', () => {
  test('a device can create a valid team plus its user mapping', async () => {
    const fs = db('alice');
    const b = writeBatch(fs);
    b.set(doc(fs, 'teams', TEAM), validTeam('alice'));
    b.set(doc(fs, 'users', 'alice'), { teamId: TEAM, joinedAt: serverTimestamp() });
    await assertSucceeds(b.commit());
  });

  test('a team needs 4-6 members', async () => {
    await assertFails(setDoc(doc(db('alice'), 'teams', TEAM), { ...validTeam('alice'), members: ['A', 'B', 'C'] }));
    await assertFails(setDoc(doc(db('alice'), 'teams', TEAM), { ...validTeam('alice'), members: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] }));
  });

  test('cannot pre-assign symbols, zones or other members', async () => {
    await assertFails(setDoc(doc(db('alice'), 'teams', TEAM), { ...validTeam('alice'), unlockedZone: 2 }));
    await assertFails(setDoc(doc(db('alice'), 'teams', TEAM), { ...validTeam('alice'), symbols: ['x'] }));
    await assertFails(setDoc(doc(db('alice'), 'teams', TEAM), { ...validTeam('alice'), memberUids: ['alice', 'bob'] }));
  });

  test('unauthenticated users cannot create teams', async () => {
    await assertFails(setDoc(doc(anonDb(), 'teams', TEAM), validTeam('alice')));
  });

  test('registration can be closed', async () => {
    await seed((fs) => setDoc(doc(fs, 'config', 'public'), { registrationOpen: false }));
    await assertFails(setDoc(doc(db('alice'), 'teams', TEAM), validTeam('alice')));
  });

  test('cannot map yourself to a team you are not in', async () => {
    await seedTeam();
    await assertFails(setDoc(doc(db('mallory'), 'users', 'mallory'), { teamId: TEAM }));
  });
});

describe('joining', () => {
  beforeEach(seedTeam);

  test('a device with the code can add itself', async () => {
    const fs = db('bob');
    const b = writeBatch(fs);
    b.update(doc(fs, 'teams', TEAM), { memberUids: arrayUnion('bob') });
    b.set(doc(fs, 'users', 'bob'), { teamId: TEAM, joinedAt: serverTimestamp() });
    await assertSucceeds(b.commit());
  });

  test('cannot add someone else or change other fields', async () => {
    await assertFails(updateDoc(doc(db('bob'), 'teams', TEAM), { memberUids: arrayUnion('carol') }));
    await assertFails(updateDoc(doc(db('alice'), 'teams', TEAM), { unlockedZone: 2 }));
    await assertFails(updateDoc(doc(db('alice'), 'teams', TEAM), { name: 'Hacked' }));
  });

  test('re-sent registration and join batches succeed (SDK retries after a lost ack)', async () => {
    // Registration re-sent: same data, new server timestamp
    const fs = db('alice');
    const reg = writeBatch(fs);
    reg.set(doc(fs, 'teams', TEAM), validTeam('alice'));
    reg.set(doc(fs, 'users', 'alice'), { teamId: TEAM, joinedAt: serverTimestamp() });
    await assertSucceeds(reg.commit());
    // Join re-sent: arrayUnion of an existing member changes nothing
    await assertSucceeds(updateDoc(doc(db('bob'), 'teams', TEAM), { memberUids: arrayUnion('bob') }));
    const bob = db('bob');
    const again = writeBatch(bob);
    again.update(doc(bob, 'teams', TEAM), { memberUids: arrayUnion('bob') });
    again.set(doc(bob, 'users', 'bob'), { teamId: TEAM, joinedAt: serverTimestamp() });
    await assertSucceeds(again.commit());
    // ...but a non-creator still cannot rewrite the team
    await assertFails(setDoc(doc(db('bob'), 'teams', TEAM), { ...validTeam('alice'), name: 'Altceva' }));
    await assertFails(setDoc(doc(db('mallory'), 'teams', TEAM), validTeam('alice')));
  });

  test('teams can only be listed by admins', async () => {
    await assertFails(getDocs(collection(db('alice'), 'teams')));
    await assertSucceeds(getDocs(collection(db('boss'), 'teams')));
    await assertSucceeds(updateDoc(doc(db('boss'), 'teams', TEAM), { unlockedZone: 1, symbols: ['a', 'b'] }));
  });
});

describe('submissions', () => {
  beforeEach(seedTeam);
  const sub = (fs, task = 'waldo') => doc(fs, 'teams', TEAM, 'submissions', task);

  test('members can create and submit; others cannot read or write', async () => {
    await assertSucceeds(setDoc(sub(db('alice')), { taskId: 'waldo', status: 'in_progress', files: {} }));
    await assertSucceeds(updateDoc(sub(db('alice')), { status: 'submitted' }));
    await assertFails(getDoc(sub(db('mallory'))));
    await assertFails(setDoc(sub(db('mallory'), 'comic'), { status: 'in_progress' }));
  });

  test('teams cannot approve themselves or award points', async () => {
    await assertFails(setDoc(sub(db('alice')), { status: 'approved' }));
    await assertFails(setDoc(sub(db('alice')), { status: 'submitted', points: 100 }));
  });

  test('approved submissions are frozen for the team', async () => {
    await seed((fs) => setDoc(sub(fs), { status: 'approved', points: 10 }));
    await assertFails(updateDoc(sub(db('alice')), { status: 'submitted', files: {} }));
  });

  test('rejected submissions can be redone', async () => {
    await seed((fs) => setDoc(sub(fs), { status: 'rejected', feedback: 'blurry' }));
    await assertSucceeds(updateDoc(sub(db('alice')), { status: 'in_progress', files: { photo: { url: 'x' } } }));
  });

  test('alarm start time cannot be cleared or reset later by the team, only by admins', async () => {
    await seed((fs) => setDoc(sub(fs, 'alarma'), { status: 'in_progress', activatedAt: new Date(1000) }));
    await assertFails(setDoc(sub(db('alice'), 'alarma'), { status: 'in_progress' }));
    await assertFails(updateDoc(sub(db('alice'), 'alarma'), { activatedAt: new Date() })); // restart much later
    await assertSucceeds(updateDoc(sub(db('alice'), 'alarma'), { answers: { attempts: 1 } }));
    await assertSucceeds(setDoc(sub(db('boss'), 'alarma'), { status: 'in_progress' }));
  });

  test('memory counts can be saved as drafts and resubmitted', async () => {
    await assertSucceeds(setDoc(sub(db('alice'), 'memorie'), { status: 'in_progress', answers: { counts: { '1|pisică': 3 } } }));
    await assertSucceeds(setDoc(sub(db('alice'), 'memorie'), { status: 'submitted', answers: { counts: { '1|pisică': 4 } } }, { merge: true }));
  });

  test('a re-sent start time (retry within 2 minutes) is accepted', async () => {
    await seed((fs) => setDoc(sub(fs, 'alarma'), { status: 'in_progress', activatedAt: new Date() }));
    await assertSucceeds(setDoc(sub(db('alice'), 'alarma'), { status: 'in_progress', activatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(updateDoc(sub(db('alice'), 'alarma'), { activatedAt: new Date(Date.now() + 10 * 60 * 1000) }));
  });

  test('admins can read all submissions via collection group', async () => {
    await seed((fs) => setDoc(sub(fs), { status: 'submitted' }));
    await assertSucceeds(getDocs(collectionGroup(db('boss'), 'submissions')));
    await assertFails(getDocs(collectionGroup(db('alice'), 'submissions')));
  });
});

describe('answer checks', () => {
  beforeEach(seedTeam);
  const check = (fs, id) => doc(fs, 'teams', TEAM, 'checks', id);

  test('alarm code: only the correct code is accepted', async () => {
    await assertFails(setDoc(check(db('alice'), 'alarm'), { code: '0000' }));
    await assertSucceeds(setDoc(check(db('alice'), 'alarm'), { code: '4815' }));
    await assertFails(setDoc(check(db('mallory'), 'alarm'), { code: '4815' }));
  });

  test('cipher: each code is checked against its own secret answer', async () => {
    const fs = db('alice');
    await assertFails(setDoc(check(fs, 'cipher_16_7_24_26_22_1_15_1'), { key: '16_7_24_26_22_1_15_1', text: 'MATUSALEM' }));
    await assertSucceeds(setDoc(check(fs, 'cipher_16_7_24_26_22_1_15_1'), { key: '16_7_24_26_22_1_15_1', text: 'METUSALA' }));
    await assertSucceeds(setDoc(check(fs, 'cipher_24_26_4_1_15_5_1_11_17'), { key: '24_26_4_1_15_5_1_11_17', text: 'TUBALCAIN' }));
    // right answer, wrong code / mismatched doc id / unknown code
    await assertFails(setDoc(check(fs, 'cipher_24_26_4_1_15_5_1_11_17'), { key: '24_26_4_1_15_5_1_11_17', text: 'METUSALA' }));
    await assertFails(setDoc(check(fs, 'cipher_24_26_4_1_15_5_1_11_17'), { key: '16_7_24_26_22_1_15_1', text: 'METUSALA' }));
    await assertFails(setDoc(check(fs, 'cipher_1_2_3'), { key: '1_2_3', text: 'METUSALA' }));
    await assertFails(setDoc(check(db('mallory'), 'cipher_16_7_24_26_22_1_15_1'), { key: '16_7_24_26_22_1_15_1', text: 'METUSALA' }));
  });

  test('secret answers are hidden from teams but config is public', async () => {
    await assertFails(getDoc(doc(db('alice'), 'secret', 'answers')));
    await assertFails(getDoc(doc(db('alice'), 'qrCodes', 'tokenAAAA1111')));
    await assertSucceeds(getDoc(doc(anonDb(), 'config', 'public')));
    await assertFails(setDoc(doc(db('alice'), 'config', 'public'), { comicStory: 'x' }));
  });
});

describe('QR codes', () => {
  beforeEach(seedTeam);
  const scan = (fs, token) => doc(fs, 'teams', TEAM, 'qr', token);

  test('valid token with matching index is accepted; a re-sent scan is a harmless no-op', async () => {
    await assertSucceeds(setDoc(scan(db('alice'), 'tokenAAAA1111'), { index: 1, scannedAt: serverTimestamp(), scannedBy: 'alice' }));
    await assertSucceeds(setDoc(scan(db('alice'), 'tokenAAAA1111'), { index: 1, scannedAt: serverTimestamp(), scannedBy: 'alice' }));
    await assertFails(setDoc(scan(db('alice'), 'tokenAAAA1111'), { index: 2, scannedAt: serverTimestamp() }));
    await assertFails(setDoc(scan(db('alice'), 'tokenAAAA1111'), { index: 1, bonus: 100 }));
    await assertFails(setDoc(scan(db('mallory'), 'tokenAAAA1111'), { index: 1 }));
  });

  test('unknown token or wrong index is rejected', async () => {
    await assertFails(setDoc(scan(db('alice'), 'fakeToken999'), { index: 1 }));
    await assertFails(setDoc(scan(db('alice'), 'tokenAAAA1111'), { index: 2 }));
  });
});

describe('storage', () => {
  beforeEach(seedTeam);
  const bytes = new Uint8Array([1, 2, 3]);

  test('members can upload photos/videos to their team folder', async () => {
    const st = env.authenticatedContext('alice').storage();
    await assertSucceeds(uploadBytes(ref(st, `teams/${TEAM}/waldo/photo-1.jpg`), bytes, { contentType: 'image/jpeg' }));
    await assertSucceeds(uploadBytes(ref(st, `teams/${TEAM}/sfat/video-1.mp4`), bytes, { contentType: 'video/mp4' }));
  });

  test('non-members and wrong file types are rejected', async () => {
    const mallory = env.authenticatedContext('mallory').storage();
    await assertFails(uploadBytes(ref(mallory, `teams/${TEAM}/waldo/x.jpg`), bytes, { contentType: 'image/jpeg' }));
    const alice = env.authenticatedContext('alice').storage();
    await assertFails(uploadBytes(ref(alice, `teams/${TEAM}/waldo/x.html`), bytes, { contentType: 'text/html' }));
  });

  test('public folder: anyone reads, only admins write', async () => {
    const boss = env.authenticatedContext('boss').storage();
    await assertSucceeds(uploadBytes(ref(boss, 'public/objectives/1.jpg'), bytes, { contentType: 'image/jpeg' }));
    const alice = env.authenticatedContext('alice').storage();
    await assertFails(uploadBytes(ref(alice, 'public/objectives/2.jpg'), bytes, { contentType: 'image/jpeg' }));
    await assertSucceeds(getBytes(ref(env.unauthenticatedContext().storage(), 'public/objectives/1.jpg')));
  });
});
