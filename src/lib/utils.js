// ---------- text / cipher ----------

/** Uppercase, strip Romanian diacritics, keep only A-Z / 0-9, collapse to single spaces. */
export function normalizeText(s) {
  return (s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[șş]/gi, 's')
    .replace(/[țţ]/gi, 't')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

/** Compact form used to compare cipher answers: "Maher-Șalal-Haș-Baz" -> "MAHERSALALHASBAZ". */
export const compactAnswer = (s) => normalizeText(s).replace(/ /g, '');

// Romanian alphabet, 31 letters: A=1, Ă=2, Â=3, B=4 ... Ș=23, T=24, Ț=25 ... Z=31
export const RO_ALPHABET = [...'AĂÂBCDEFGHIÎJKLMNOPQRSȘTȚUVWXYZ'];

/** "Tubal-Cain" -> "24-26-4-1-15 · 5-1-11-17" (letters joined by "-", words by " · "). */
export function encodeRomanian(word) {
  return word
    .replace(/ş/g, 'ș').replace(/Ş/g, 'Ș').replace(/ţ/g, 'ț').replace(/Ţ/g, 'Ț')
    .toUpperCase()
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => [...w].map((ch) => RO_ALPHABET.indexOf(ch) + 1).filter((n) => n > 0).join('-'))
    .join(' · ');
}

/** Stable id for a code, safe as a Firestore map key / document id: "24-26-4-1-15 · 5-1-11-17" -> "24_26_4_1_15_5_1_11_17". */
export const cipherKey = (code) => code.replace(/[^0-9]+/g, '_').replace(/^_|_$/g, '');

export const codeSum = (code) => (code.match(/\d+/g) || []).map(Number).reduce((a, b) => a + b, 0);

/** Parses lines like "Metusala" or "Metusala   16-7-24-26-22-1-15-1   112" (the pasted table). */
export function parseCipherList(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const name = line.split(/\s*\d/)[0].trim();
      const code = encodeRomanian(name);
      const givenCode = (line.slice(name.length).match(/\d+(?:\s*[-·]\s*\d+)*/) || [null])[0];
      const mismatch = givenCode && givenCode.replace(/\s+/g, '') !== code.replace(/\s+/g, '');
      return { name, code, key: cipherKey(code), sum: codeSum(code), mismatch: !!mismatch, givenCode };
    })
    .filter((w) => w.name);
}

/**
 * Symbol list for "Memorie fotografică", one per line: "pisică = 3", or with the video number "1: pisică = 3".
 * Returns [{ key, name, video, count }] (count null when missing).
 */
export function parseSymbolPool(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(?:(\d)\s*[:.)]\s*)?(.+?)\s*(?:[=:]\s*(\d+))?\s*$/);
      const video = m[1] ? Number(m[1]) : null;
      const name = m[2].trim();
      return { key: video ? `${video}|${name}` : name, name, video, count: m[3] != null ? Number(m[3]) : null };
    });
}

// ---------- codes ----------

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

export function randomCode(len = 6, alphabet = CODE_ALPHABET) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export const randomToken = (len = 16) =>
  randomCode(len, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');

/** Accepts ".../qr/3-AbCdEf" or "3-AbCdEf". */
export function parseQrPayload(text) {
  const m = String(text || '').match(/(?:^|\/qr\/)([1-9])-([A-Za-z0-9]{8,40})\s*$/);
  return m ? { index: Number(m[1]), token: m[2] } : null;
}

// ---------- time ----------

export function toMillis(ts) {
  if (!ts) return null;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'number') return ts;
  return null;
}

export function formatDuration(totalSec) {
  if (totalSec == null || isNaN(totalSec)) return '–';
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m % 60)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

export function formatTime(ts) {
  const ms = toMillis(ts);
  if (!ms) return '–';
  return new Date(ms).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
}

export function formatBytes(n) {
  if (!n) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}

// ---------- media ----------

/** Downscale large photos to save mobile data. Falls back to the original file (e.g. HEIC on Chrome). */
export async function compressImage(file, maxSide = 2400, quality = 0.85) {
  if (!file.type.startsWith('image/') || file.size < 1.5 * 1024 * 1024 || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export function getVideoDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    const done = (val) => {
      URL.revokeObjectURL(url);
      resolve(val);
    };
    v.onloadedmetadata = () => done(isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 8000);
    v.src = url;
  });
}

export function fileExtension(file) {
  const fromName = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
  if (fromName && fromName.length <= 5) return fromName;
  const fromType = (file.type.split('/')[1] || 'bin').replace('quicktime', 'mov').replace('jpeg', 'jpg');
  return fromType;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function errorMessage(err) {
  const code = err?.code || '';
  if (code.includes('permission-denied') || code.includes('unauthorized')) return 'Acces refuzat.';
  if (code.includes('unavailable') || code.includes('network')) return 'Problemă de conexiune. Încercați din nou.';
  if (code.includes('canceled')) return 'Încărcare anulată.';
  if (code.includes('quota')) return 'Spațiul de stocare este plin. Anunțați un organizator.';
  return err?.message || 'A apărut o eroare.';
}
