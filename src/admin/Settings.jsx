import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase.js';
import { useAdminData } from './AdminData.jsx';
import { assignCipherCodesToAll, regenerateQrCodes, saveConfig, saveSecret } from './actions.js';
import { Notice } from '../components/ui.jsx';
import { CIPHER_WORDS_PER_TEAM, QR_COUNT } from '../data/zones.js';
import { TARGETS } from '../data/map.js';
import { compactAnswer, compressImage, errorMessage, parseCipherList, randomToken } from '../lib/utils.js';

function useSaver() {
  const [state, setState] = useState({ busy: false, msg: '', tone: 'ok' });
  const run = async (fn, okMsg = 'Salvat ✓') => {
    setState({ busy: true, msg: '', tone: 'ok' });
    try {
      await fn();
      setState({ busy: false, msg: okMsg, tone: 'ok' });
      setTimeout(() => setState((s) => (s.msg === okMsg ? { ...s, msg: '' } : s)), 2500);
    } catch (err) {
      setState({ busy: false, msg: errorMessage(err), tone: 'bad' });
    }
  };
  return [state, run];
}

function SaveRow({ state, onClick, label = 'Salvează' }) {
  return (
    <div className="row gap">
      <button className="btn btn-primary btn-sm" disabled={state.busy} onClick={onClick}>
        {state.busy ? '...' : label}
      </button>
      {state.msg && <span className={`small ${state.tone === 'bad' ? 'text-bad' : 'text-ok'}`}>{state.msg}</span>}
    </div>
  );
}

export default function Settings() {
  const { config, secret, settingsReady } = useAdminData();
  // Wait for server data so the forms start with the stored values.
  if (!settingsReady) return <p className="muted">Se încarcă...</p>;

  return (
    <div className="stack-lg settings">
      <h1>Setări joc</h1>
      <Notice>
        Pregătiți înainte de eveniment: citatele, codurile numerice (apoi alocați-le echipelor), codul alarmei, codurile QR, poza cu Waldo și pozele
        cu obiective. Zonele se deschid din pagina Echipe.
      </Notice>
      <GeneralSettings config={config} />
      <AudioSettings config={config} secret={secret} />
      <CipherSettings secret={secret} />
      <WaldoSettings config={config} />
      <AlarmSettings config={config} secret={secret} />
      <QrSettings secret={secret} />
      <ObjectiveSettings config={config} />
    </div>
  );
}

/** Upload an organizer image to Storage (public/...) and return { url, path }. */
async function uploadPublicImage(folder, name, file) {
  const img = await compressImage(file, 1800);
  const path = `public/${folder}/${name}-${Date.now()}.${img.type === 'image/png' ? 'png' : 'jpg'}`;
  const r = ref(storage, path);
  await uploadBytes(r, img, { contentType: img.type || 'image/jpeg' });
  return { url: await getDownloadURL(r), path };
}

function GeneralSettings({ config }) {
  const [open, setOpen] = useState(config.registrationOpen !== false);
  const [autoUnlock, setAutoUnlock] = useState(config.autoUnlock !== false);
  const [announcement, setAnnouncement] = useState(config.announcement || '');
  const [state, run] = useSaver();
  return (
    <section className="card stack">
      <h2 className="card-title">General</h2>
      <label className="check">
        <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} /> Înregistrarea echipelor noi este deschisă
      </label>
      <label className="check">
        <input type="checkbox" checked={autoUnlock} onChange={(e) => setAutoUnlock(e.target.checked)} /> O echipă trece automat în zona următoare
        după ce trimite toate probele zonei curente
      </label>
      <label className="field">
        <span>Anunț afișat tuturor echipelor (opțional)</span>
        <input value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="ex: Ne vedem la House of Joy!" />
      </label>
      <SaveRow state={state} onClick={() => run(() => saveConfig({ registrationOpen: open, autoUnlock, announcement: announcement.trim() }))} />
    </section>
  );
}

function AudioSettings({ config, secret }) {
  const [audios, setAudios] = useState(() => Array.from({ length: 5 }, (_, i) => config.audios?.[i] || { url: '' }));
  const [answers, setAnswers] = useState(() => Array.from({ length: 5 }, (_, i) => secret.quoteAnswers?.[i] || ''));
  const [uploading, setUploading] = useState(null);
  const [state, run] = useSaver();

  async function upload(i, file) {
    setUploading(i);
    try {
      const r = ref(storage, `public/audio/${i + 1}-${Date.now()}-${file.name}`);
      await uploadBytes(r, file, { contentType: file.type || 'audio/mpeg' });
      const url = await getDownloadURL(r);
      const next = audios.map((a, j) => (j === i ? { url, name: file.name } : a));
      setAudios(next);
      await saveConfig({ audios: next });
    } catch (err) {
      alert(errorMessage(err));
    }
    setUploading(null);
  }

  return (
    <section className="card stack">
      <h2 className="card-title">Ce ai auzit: înregistrări audio</h2>
      {audios.map((a, i) => (
        <div key={i} className="field stack-sm">
          <b>Audio {i + 1}</b>
          {a.url && <audio controls preload="none" src={a.url} />}
          <input type="file" accept="audio/*" aria-label={`Audio ${i + 1}`} disabled={uploading !== null} onChange={(e) => e.target.files?.[0] && upload(i, e.target.files[0])} />
          {uploading === i && <span className="small muted">Se încarcă...</span>}
          <input placeholder="Răspunsul corect" value={answers[i]} onChange={(e) => setAnswers(answers.map((x, j) => (j === i ? e.target.value : x)))} />
        </div>
      ))}
      <SaveRow state={state} label="Salvează răspunsurile" onClick={() => run(() => saveSecret({ quoteAnswers: answers }))} />
    </section>
  );
}

function CipherSettings({ secret }) {
  const { teams } = useAdminData();
  const initial = (secret.cipherWords || []).map((w) => w.name).join('\n') || 'Ascult\nGlas\nPăstor\nCrede\nLumină';
  const [text, setText] = useState(initial);
  const [state, run] = useSaver();
  const [assignState, runAssign] = useSaver();
  const parsed = parseCipherList(text);
  const mismatches = parsed.filter((w) => w.mismatch);

  return (
    <section className="card stack">
      <h2 className="card-title">Cod numeric: cuvinte</h2>
      <p className="muted small">
        Câte un nume pe linie (sau lipiți tabelul cu nume, cod și sumă). Codurile se calculează automat după alfabetul românesc (A=1, Ă=2, Â=3 … Z=31).
        Numele sunt secrete și sunt păstrate doar pentru organizatori; echipele văd numai codurile.
      </p>
      <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Metusala\nMefiboșet\nAhitofel\n...'} />
      {mismatches.length > 0 && (
        <Notice tone="warn">
          Codul lipit nu corespunde numelui pentru: {mismatches.map((m) => `${m.name} (lipit ${m.givenCode}, calculat ${m.code})`).join('; ')}
        </Notice>
      )}
      {parsed.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Nume</th>
                <th>Cod</th>
                <th>Sumă</th>
              </tr>
            </thead>
            <tbody>
              {parsed.map((w) => (
                <tr key={w.key}>
                  <td>{w.name}</td>
                  <td className="mono">{w.code}</td>
                  <td>{w.sum}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <SaveRow
        state={state}
        onClick={() =>
          run(() =>
            saveSecret({
              cipherWords: parsed.map(({ name, code, key, sum }) => ({ name, code, key, sum })),
              cipherAnswers: Object.fromEntries(parsed.map((w) => [w.key, compactAnswer(w.name)])),
            })
          )
        }
      />
      <hr />
      <p className="small">Fiecare echipă primește {CIPHER_WORDS_PER_TEAM} coduri aleatorii din listă (suprascrie alocările existente).</p>
      <SaveRow
        state={assignState}
        label={`Alocă câte ${CIPHER_WORDS_PER_TEAM} coduri echipelor`}
        onClick={() =>
          confirm('Suprascrieți codurile tuturor echipelor?') && runAssign(() => assignCipherCodesToAll(teams, secret.cipherWords || []), 'Coduri alocate ✓')
        }
      />
    </section>
  );
}

function WaldoSettings({ config }) {
  const [busy, setBusy] = useState(false);
  const photo = config.waldoPhoto;
  async function upload(file) {
    setBusy(true);
    try {
      await saveConfig({ waldoPhoto: await uploadPublicImage('waldo', 'waldo', file) });
    } catch (err) {
      alert(errorMessage(err));
    }
    setBusy(false);
  }
  return (
    <section className="card stack">
      <h2 className="card-title">Find Waldo: fotografia-model</h2>
      <p className="muted small">Opțional: echipele o văd în aplicație, ca să-l recunoască pe Waldo.</p>
      <div className="objective-item stack-sm" style={{ maxWidth: 320 }}>
        {photo?.url ? <img src={photo.url} alt="Waldo" /> : <div className="placeholder">fără poză</div>}
        <input
          type="file"
          accept="image/*"
          aria-label="Fotografia-model cu Waldo"
          disabled={busy}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
        {busy && <span className="small muted">Se încarcă...</span>}
      </div>
    </section>
  );
}

function AlarmSettings({ config, secret }) {
  const [code, setCode] = useState(secret.alarmCode || '3567');
  const [hint, setHint] = useState(config.alarmHint || '1. Câte zile a stat Iona în pântecele peștelui? 2. Câte pietre și-a ales David? 3. În câte zile a făcut Dumnezeu cerul și pământul? 4. Câtor biserici le scrie Ioan în Apocalipsa?');
  const [state, run] = useSaver();
  return (
    <section className="card stack">
      <h2 className="card-title">Dezarmează alarma</h2>
      <label className="field inline">
        <span>Cod de dezarmare (4 cifre)</span>
        <input className="mono" inputMode="numeric" maxLength={4} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} />
      </label>
      <label className="field">
        <span>Indiciu afișat pe ecranul alarmei: unde se găsesc cifrele</span>
        <textarea rows={3} value={hint} onChange={(e) => setHint(e.target.value)} placeholder="ex: Cifra 1: anul de pe statuia lui ... (ultima cifră). Cifra 2: ..." />
      </label>
      <SaveRow
        state={state}
        onClick={() =>
          code.length !== 4
            ? alert('Codul trebuie să aibă exact 4 cifre.')
            : run(async () => {
                await saveSecret({ alarmCode: code });
                await saveConfig({ alarmHint: hint });
              })
        }
      />
    </section>
  );
}

function QrSettings({ secret }) {
  const [genState, runGen] = useSaver();
  const hasCodes = (secret.qrTokens || []).length > 0;
  return (
    <section className="card stack">
      <h2 className="card-title">Coduri QR</h2>
      <p className="muted small">Câte un cod pentru fiecare țintă: codul #1 se pune la ținta 1. Se pot genera și printa înainte să încărcați pozele.</p>
      <div className="row gap wrap">
        <SaveRow
          state={genState}
          label={hasCodes ? 'Regenerează codurile QR' : 'Generează codurile QR'}
          onClick={() =>
            (!hasCodes || confirm('Codurile vechi (deja printate) nu vor mai funcționa. Continuați?')) &&
            runGen(() => regenerateQrCodes(QR_COUNT, () => randomToken(16)), 'Coduri generate ✓')
          }
        />
        {hasCodes && (
          <Link className="btn btn-secondary btn-sm" to="/admin/qr">
            🖨 Printează codurile
          </Link>
        )}
      </div>
    </section>
  );
}

function ObjectiveSettings({ config }) {
  const [items, setItems] = useState(() => Array.from({ length: 4 }, (_, i) => config.objectives?.[i] || { url: '', caption: '' }));
  const [state, run] = useSaver();
  const [uploading, setUploading] = useState(null);

  async function upload(i, file) {
    setUploading(i);
    try {
      const uploaded = await uploadPublicImage('objectives', String(i + 1), file);
      const next = items.map((x, j) => (j === i ? { ...x, ...uploaded } : x));
      setItems(next);
      await saveConfig({ objectives: next });
    } catch (err) {
      alert(errorMessage(err));
    }
    setUploading(null);
  }

  return (
    <section className="card stack">
      <h2 className="card-title">Pozele de la ținte (se pot încărca oricând)</h2>
      <div className="objective-grid">
        {items.map((it, i) => (
          <div key={i} className="objective-item stack-sm">
            <b>Poza ținta {i + 1}</b>
            {it.url ? <img src={it.url} alt="" /> : <div className="placeholder">fără poză</div>}
            <input type="file" accept="image/*" disabled={uploading !== null} onChange={(e) => e.target.files?.[0] && upload(i, e.target.files[0])} />
            {uploading === i && <span className="small muted">Se încarcă...</span>}
            <input placeholder="Descriere (opțional)" value={it.caption || ''} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
          </div>
        ))}
      </div>
      <SaveRow state={state} label="Salvează descrierile" onClick={() => run(() => saveConfig({ objectives: items }))} />
    </section>
  );
}
