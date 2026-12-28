import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { auth, db, storage } from '../firebase.js';
import { TASKS_BY_ID } from '../data/zones.js';
import { compressImage, fileExtension } from '../lib/utils.js';

const EXT_TYPES = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
  mkv: 'video/x-matroska',
};

export const submissionRef =(teamId, taskId) => doc(db, 'teams', teamId, 'submissions', taskId);

/** Merge data into a team's submission, keeping a valid team status. */
export async function saveSubmission(teamId, taskId, current, data = {}) {
  const task = TASKS_BY_ID[taskId];
  let status = data.status;
  if (!status) {
    status = current?.status && current.status !== 'rejected' ? current.status : 'in_progress';
  }
  await setDoc(
    submissionRef(teamId, taskId),
    {
      taskId,
      zoneId: task.zoneId,
      ...data,
      status,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser?.uid || null,
      ...(status === 'submitted' && current?.status !== 'submitted' ? { submittedAt: serverTimestamp() } : {}),
    },
    { merge: true }
  );
}

export async function submitTask(teamId, taskId) {
  await updateDoc(submissionRef(teamId, taskId), {
    status: 'submitted',
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: auth.currentUser?.uid || null,
  });
}

/** Upload a file for a task slot; resolves with the file info stored in the submission. */
export function uploadSlotFile({ teamId, taskId, slotId, file, onProgress, onTask }) {
  return (async () => {
    const prepared = file.type.startsWith('image/') ? await compressImage(file) : file;
    const ext = fileExtension(prepared);
    const path = `teams/${teamId}/${taskId}/${slotId}-${Date.now()}.${ext}`;
    const contentType = prepared.type || EXT_TYPES[ext] || 'application/octet-stream';
    const task = uploadBytesResumable(ref(storage, path), prepared, {
      contentType,
      customMetadata: { teamId, taskId, slotId, originalName: file.name },
    });
    onTask?.(task);
    await new Promise((resolve, reject) => {
      task.on('state_changed', (s) => onProgress?.(s.bytesTransferred / (s.totalBytes || 1)), reject, resolve);
    });
    const url = await getDownloadURL(task.snapshot.ref);
    return {
      path,
      url,
      contentType,
      name: file.name,
      size: prepared.size,
      uploadedBy: auth.currentUser?.uid || null,
      uploadedAt: Date.now(),
    };
  })();
}
