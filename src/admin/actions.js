import { collection, doc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import { spreadPick, symbolAssignments } from '../lib/assign.js';
import { CIPHER_WORDS_PER_TEAM } from '../data/zones.js';

const subRef = (teamId, taskId) => doc(db, 'teams', teamId, 'submissions', taskId);

export async function reviewSubmission(teamId, taskId, { status, points, feedback }) {
  await setDoc(
    subRef(teamId, taskId),
    {
      taskId,
      status,
      points: status === 'approved' ? Number(points) || 0 : 0,
      feedback: feedback || '',
      reviewedAt: serverTimestamp(),
      reviewedBy: auth.currentUser?.uid || null,
    },
    { merge: true }
  );
}

/** Deletes the team's submission for a task (and related checks / QR scans), so the team can start over. */
export async function resetSubmission(teamId, taskId) {
  const batch = writeBatch(db);
  batch.delete(subRef(teamId, taskId));
  if (taskId === 'alarma') batch.delete(doc(db, 'teams', teamId, 'checks', 'alarm'));
  if (taskId === 'cifru') {
    const checks = await getDocs(collection(db, 'teams', teamId, 'checks'));
    checks.forEach((d) => d.id.startsWith('cipher_') && batch.delete(d.ref));
  }
  if (taskId === 'qr') {
    const scans = await getDocs(collection(db, 'teams', teamId, 'qr'));
    scans.forEach((d) => batch.delete(d.ref));
  }
  await batch.commit();
}

export async function updateTeam(teamId, data) {
  await updateDoc(doc(db, 'teams', teamId), data);
}

/** Eliberează un nume (telefon schimbat sau nume ales greșit). */
export async function releaseMember(teamId, index, uid) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'teams', teamId, 'claims', String(index)));
  batch.delete(doc(db, 'teams', teamId, 'devices', uid));
  batch.delete(doc(db, 'teams', teamId, 'positions', uid));
  await batch.commit();
}

export async function deleteTeam(teamId) {
  const batch = writeBatch(db);
  for (const sub of ['submissions', 'checks', 'qr', 'trail', 'positions', 'claims', 'devices']) {
    const qs = await getDocs(collection(db, 'teams', teamId, sub));
    qs.forEach((d) => batch.delete(d.ref));
  }
  batch.delete(doc(db, 'teams', teamId));
  await batch.commit();
}

export async function assignSymbolsToAll(teams, pool) {
  const picks = symbolAssignments(teams.length, pool);
  const batch = writeBatch(db);
  teams.forEach((t, i) => batch.update(doc(db, 'teams', t.id), { symbols: picks[i] }));
  await batch.commit();
}

/** Codes for "Cod numeric". words: [{ key, code, name }]; only key + code go to the team. */
export async function assignCipherCodesToAll(teams, words) {
  const picks = spreadPick(words, teams.length, CIPHER_WORDS_PER_TEAM);
  const batch = writeBatch(db);
  teams.forEach((t, i) => batch.update(doc(db, 'teams', t.id), { cipherCodes: picks[i].map((w) => ({ key: w.key, code: w.code })) }));
  await batch.commit();
}

export async function saveConfig(data) {
  await setDoc(doc(db, 'config', 'public'), { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

export async function saveSecret(data) {
  await setDoc(doc(db, 'secret', 'answers'), { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

/** Replace all QR codes with new random tokens. */
export async function regenerateQrCodes(count, makeToken) {
  const old = await getDocs(collection(db, 'qrCodes'));
  const batch = writeBatch(db);
  old.forEach((d) => batch.delete(d.ref));
  const tokens = Array.from({ length: count }, (_, i) => ({ index: i + 1, token: makeToken() }));
  tokens.forEach((t) => batch.set(doc(db, 'qrCodes', t.token), { index: t.index }));
  batch.set(doc(db, 'secret', 'answers'), { qrTokens: tokens }, { merge: true });
  await batch.commit();
  return tokens;
}
