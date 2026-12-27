import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import { QR_COUNT } from '../data/zones.js';
import { saveSubmission } from './submissions.js';
import { parseQrPayload } from '../lib/utils.js';

/**
 * Register a scanned QR payload for the team.
 * Returns { status: 'ok' | 'duplicate' | 'invalid', index }.
 */
export async function registerQrScan({ teamId, payload, qrScans, sub }) {
  const parsed = parseQrPayload(payload);
  if (!parsed) return { status: 'invalid' };
  const { index, token } = parsed;
  if (qrScans.some((s) => s.id === token || s.index === index)) return { status: 'duplicate', index };
  const scanRef = doc(db, 'teams', teamId, 'qr', token);
  const existing = await getDoc(scanRef).catch(() => null);
  if (existing?.exists()) return { status: 'duplicate', index };
  try {
    await setDoc(scanRef, {
      index,
      scannedAt: serverTimestamp(),
      scannedBy: auth.currentUser?.uid || null,
    });
  } catch (err) {
    if (err?.code === 'permission-denied') return { status: 'invalid' };
    throw err;
  }
  const found = new Set([...qrScans.map((s) => s.index), index]).size;
  await saveSubmission(teamId, 'qr', sub, {
    answers: { found },
    ...(found >= QR_COUNT ? { status: 'submitted' } : {}),
  }).catch(() => {});
  return { status: 'ok', index, found };
}
