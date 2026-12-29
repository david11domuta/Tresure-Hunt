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
      <QuoteSettings config={config} secret={secret} />
      <AudioSettings config={config} secret={secret} />
      <CipherSettings secret={secret} />
      <WaldoSettings config={config} />
      <TargetAlarmSettings config={config} secret={secret} />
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

const DEFAULT_QUOTES = `Oile Mele ascultă glasul Meu; Eu le cunosc, și ele fug după Mine. | Oile Mele ascultă glasul Meu; Eu le cunosc, și ele vin după Mine.
Credința vine în urma vederii. | Credința vine în urma auzirii.
Iată, Eu stau la ușă și aștept. | Iată, Eu stau la ușă și bat.
Vorbește, Doamne, căci robul Tău privește. | Vorbește, Doamne, căci robul Tău ascultă.
Domnul este Păstorul meu: nu voi duce lipsă de nimic. | Domnul este Păstorul meu: nu voi duce lipsă de nimic.
Dumnezeu nu îți dă mai mult decât poți duce. | nu e din Biblie
Ajută-te singur și Dumnezeu te va ajuta. | nu e din Biblie
Cereți și vi se va vinde. | Cereți și vi se va da.`;

function QuoteSettings({ config, secret }) {
  const [text, setText] = useState(() => (config.quotes || []).map((q, i) => `${q} | ${secret.quoteAnswers?.[i] || ''}`).join('\n') || DEFAULT_QUOTES);
  const [state, run] = useSaver();
  const rows = text.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter(([shown]) => shown);
  return (
    <section className="card stack">
      <h2 className="card-title">Ce vezi e real: citate</h2>
      <p className="muted small">Un citat pe linie: <code>citatul arătat | răspunsul corect</code>. Puteți adăuga oricâte.</p>
      <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} />
      <SaveRow
        state={state}
        onClick={() =>
          run(async () => {
            await saveSecret({ quoteAnswers: rows.map(([, correct]) => correct || '') });
            await saveConfig({ quotes: rows.map(([shown]) => shown) });
          })
        }
      />
    </section>
  );
}

function AudioSettings({ config, secret }) {
  const [audios, setAudios] = useState(() => Array.from({ length: 5 }, (_, i) => config.audios?.[i] || { url: '' }));
  const [answers, setAnswers] = useState(() => Array.from({ length: 5 }, (_, i) => secret.audioAnswers?.[i] || ''));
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
      <h2 className="card-title">Ce vezi e real: înregistrări audio (opțional)</h2>
      {audios.map((a, i) => (
        <div key={i} className="field stack-sm">
          <b>Audio {i + 1}</b>
          {a.url && <audio controls preload="none" src={a.url} />}
          <input type="file" accept="audio/*" aria-label={`Audio ${i + 1}`} disabled={uploading !== null} onChange={(e) => e.target.files?.[0] && upload(i, e.target.files[0])} />
          {uploading === i && <span className="small muted">Se încarcă...</span>}
          <input placeholder="Răspunsul corect" value={answers[i]} onChange={(e) => setAnswers(answers.map((x, j) => (j === i ? e.target.value : x)))} />
        </div>
      ))}
      <SaveRow state={state} label="Salvează răspunsurile" onClick={() => run(() => saveSecret({ audioAnswers: answers }))} />
    </section>
  );
}

function CipherSettings({ secret }) {
  const { teams } = useAdminData();
  const initial = (secret.cipherWords || []).map((w) => `${w.name} | ${w.code}`).join('\n') ;
  const [text, setText] = useState(initial);
  const [state, run] = useSaver();
  const [assignState, runAssign] = useSaver();
  const parsed = parseCipherList(text);

  return (
    <section className="card stack">
      <h2 className="card-title">Cod numeric: cuvinte</h2>
      <p className="muted small">
        Un cuvânt sau mesaj pe linie: <code>Răspuns | cod</code>, oricât de lung. Puneți cel puțin {CIPHER_WORDS_PER_TEAM}. Echipele văd numai codurile.
      </p>
      <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Nume | cod" />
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
                  <td>{w.sum || '–'}</td>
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

function TargetAlarmSettings({ config, secret }) {
  const [rows, setRows] = useState(() =>
    TARGETS.map((_, i) => ({
      questions: (config.alarms?.[i]?.questions || []).join('\n') ||
        (i === 0 ? 'Câte zile a stat Iona în pântecele peștelui?\nCâte pietre și-a ales David?\nÎn câte zile a făcut Dumnezeu cerul și pământul?\nCâtor biserici le scrie Ioan în Apocalipsa?' : ''),
      code: secret.alarmCodes?.[`alarm_${i}`] || (i === 0 ? '3567' : ''),
    }))
  );
  const [state, run] = useSaver();
  const set = (i, data) => setRows(rows.map((r, j) => (j === i ? { ...r, ...data } : r)));
  const lines = (text) => text.split('\n').map((x) => x.trim()).filter(Boolean);

  function save() {
    const bad = rows.findIndex((r) => lines(r.questions).length !== 4 || r.code.length !== 4);
    if (bad >= 0) return alert(`Ținta ${bad + 1}: trebuie exact 4 întrebări și un cod de 4 cifre.`);
    run(async () => {
      await saveSecret({ alarmCodes: Object.fromEntries(rows.map((r, i) => [`alarm_${i}`, r.code])) });
      await saveConfig({ alarms: rows.map((r) => ({ questions: lines(r.questions) })) });
    });
  }

  return (
    <section className="card stack">
      <h2 className="card-title">Alarmele de la ținte</h2>
      {rows.map((r, i) => (
        <div key={i} className="stack-sm">
          <b>Ținta {i + 1}</b>
          <textarea rows={5} aria-label={`Întrebările țintei ${i + 1}`} placeholder="O întrebare pe linie" value={r.questions} onChange={(e) => set(i, { questions: e.target.value })} />
          <input inputMode="numeric" aria-label={`Codul țintei ${i + 1}`} placeholder="Codul de oprire" value={r.code} maxLength={4} onChange={(e) => set(i, { code: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
        </div>
      ))}
      <SaveRow state={state} onClick={save} />
    </section>
  );
}

function QrSettings({ secret }) {
  const [genState, runGen] = useSaver();
  const hasCodes = (secret.qrTokens || []).length > 0;
  return (
    <section className="card stack">
      <h2 className="card-title">Coduri QR</h2>
      <p className="muted small">Două coduri pentru fiecare țintă: alarma și poza. Se pot genera și printa înainte să încărcați pozele.</p>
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
