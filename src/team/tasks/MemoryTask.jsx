import { useEffect, useState } from 'react';
import { useTeam } from '../TeamContext.jsx';
import { saveSubmission } from '../submissions.js';
import { Notice } from '../../components/ui.jsx';
import { teamSymbols } from '../../data/zones.js';
import { errorMessage } from '../../lib/utils.js';

/**
 * The videos run on an external screen (twice), so the answer form is always open.
 * Each count is saved as a draft when the field loses focus; "Trimite" marks the task as submitted.
 */
export default function MemoryTask({ task, sub, locked }) {
  const { team, teamId } = useTeam();
  const symbols = teamSymbols(team);
  const saved = sub?.answers?.counts || {};
  const [counts, setCounts] = useState(() => Object.fromEntries(symbols.map((s) => [s.key, saved[s.key] ?? ''])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draftSaved, setDraftSaved] = useState(false);
  const isSubmitted = sub?.status === 'submitted' || sub?.status === 'approved';
  const complete = symbols.length > 0 && symbols.every((s) => counts[s.key] !== '' && counts[s.key] != null);

  // Pick up symbols assigned after the page was opened, and answers typed on another phone.
  const symbolKeys = symbols.map((s) => s.key).join('|');
  const savedKey = JSON.stringify(saved);
  useEffect(() => {
    setCounts((prev) => Object.fromEntries(symbols.map((s) => [s.key, prev[s.key] !== '' && prev[s.key] != null ? prev[s.key] : saved[s.key] ?? ''])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolKeys, savedKey]);

  const cleanCounts = (src) =>
    Object.fromEntries(symbols.filter((s) => src[s.key] !== '' && src[s.key] != null).map((s) => [s.key, Number(src[s.key])]));

  async function saveDraft() {
    if (locked) return;
    const clean = cleanCounts(counts);
    if (JSON.stringify(clean) === JSON.stringify(cleanCounts(saved))) return;
    try {
      await saveSubmission(teamId, task.id, sub, { answers: { counts: clean } });
      setDraftSaved(true);
      setTimeout(() => setDraftSaved(false), 1500);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await saveSubmission(teamId, task.id, sub, { answers: { counts: cleanCounts(counts) }, status: 'submitted' });
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  }

  if (symbols.length === 0) {
    return (
      <section className="card">
        <Notice tone="warn">Organizatorii nu v-au alocat încă simbolurile. Reveniți în curând.</Notice>
      </section>
    );
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2 className="card-title">Câte simboluri ați numărat?</h2>
      <p className="muted small">Completați după fiecare videoclip. Răspunsurile se salvează automat.</p>
      {symbols.map((s, i) => (
        <label key={s.key} className="count-row">
          <span>
            {s.video && <span className="symbol-video">Videoclipul {s.video}</span>}
            <span className="count-symbol" style={{ display: 'block' }}>
              {s.video ? '' : `${i + 1}. `}
              {s.name}
            </span>
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={999}
            aria-label={`Număr ${s.name}${s.video ? `, videoclipul ${s.video}` : ''}`}
            value={counts[s.key] ?? ''}
            disabled={locked}
            onChange={(e) => setCounts({ ...counts, [s.key]: e.target.value })}
            onBlur={saveDraft}
          />
        </label>
      ))}
      {draftSaved && <p className="small text-ok">Salvat ✓</p>}
      {error && <Notice tone="bad">{error}</Notice>}
      {!locked && (
        <button className="btn btn-primary btn-lg" disabled={!complete || busy}>
          {busy ? 'Se trimite...' : isSubmitted ? 'Actualizează răspunsul' : 'Trimite răspunsul ✓'}
        </button>
      )}
      {isSubmitted && <Notice tone="ok">Răspuns trimis. Îl puteți corecta până la validare.</Notice>}
    </form>
  );
}
