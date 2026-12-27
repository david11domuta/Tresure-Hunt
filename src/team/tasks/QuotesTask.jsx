import { useState } from 'react';
import { useTeam } from '../TeamContext.jsx';
import { saveSubmission } from '../submissions.js';
import { Notice } from '../../components/ui.jsx';
import { errorMessage } from '../../lib/utils.js';

/** Citate puse de organizatori; echipa scrie varianta corectă pentru fiecare. */
export default function QuotesTask({ task, sub, locked }) {
  const { teamId, config } = useTeam();
  const quotes = config.quotes || [];
  const saved = sub?.answers?.texts || {};
  const [typed, setTyped] = useState({}); // doar ce s-a scris pe telefonul acesta
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const value = (i) => typed[i] ?? saved[i] ?? '';
  const complete = quotes.length > 0 && quotes.every((_, i) => value(i).trim());
  const isSubmitted = sub?.status === 'submitted' || sub?.status === 'approved';

  async function save(extra = {}) {
    setError('');
    try {
      await saveSubmission(teamId, task.id, sub, { answers: { texts: typed }, ...extra });
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    await save({ status: 'submitted' });
    setBusy(false);
  }

  if (quotes.length === 0) {
    return (
      <section className="card">
        <Notice tone="warn">Organizatorii nu au adăugat încă citatele. Reveniți în curând.</Notice>
      </section>
    );
  }

  return (
    <form className="card stack" onSubmit={submit}>
      {quotes.map((quote, i) => (
        <label key={i} className="field">
          <span>
            {i + 1}. „{quote}”
          </span>
          <textarea
            rows={3}
            value={value(i)}
            disabled={locked}
            placeholder="Varianta corectă"
            onChange={(e) => setTyped({ ...typed, [i]: e.target.value })}
            onBlur={() => typed[i] !== undefined && typed[i] !== saved[i] && save()}
          />
        </label>
      ))}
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
