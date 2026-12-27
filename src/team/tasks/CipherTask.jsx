import { useState } from 'react';
import { doc, increment, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase.js';
import { useTeam } from '../TeamContext.jsx';
import { saveSubmission } from '../submissions.js';
import { Notice, ProgressBar } from '../../components/ui.jsx';
import { compactAnswer, errorMessage } from '../../lib/utils.js';

/** Each team gets 5 codes (team.cipherCodes = [{ key, code }]); each hides a name. */
export default function CipherTask({ task, sub, locked }) {
  const { team, teamId } = useTeam();
  const codes = team.cipherCodes || [];
  const words = sub?.answers?.words || {};
  const solvedCount = codes.filter((c) => words[c.key]?.correct).length;
  const attempts = codes.reduce((n, c) => n + (words[c.key]?.attempts || 0), 0);
  const isSubmitted = sub?.status === 'submitted' || sub?.status === 'approved';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (codes.length === 0) {
    return (
      <section className="card">
        <Notice tone="warn">Organizatorii nu v-au alocat încă codurile. Reveniți în curând.</Notice>
      </section>
    );
  }

  async function submitAnyway() {
    setBusy(true);
    try {
      await saveSubmission(teamId, task.id, sub, { status: 'submitted' });
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  }

  return (
    <>
      <section className="card">
        <ProgressBar value={solvedCount} max={codes.length} label="Coduri descifrate" tone="ok" />
      </section>
      {codes.map((c, i) => (
        <CipherWord
          key={c.key}
          index={i}
          entry={c}
          state={words[c.key]}
          locked={locked}
          teamId={teamId}
          task={task}
          sub={sub}
          total={codes.length}
          solvedCount={solvedCount}
        />
      ))}
      {error && <Notice tone="bad">{error}</Notice>}
      {!locked && !isSubmitted && attempts > 0 && solvedCount < codes.length && (
        <section className="card stack">
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={submitAnyway}>
            Trimitem proba cu {solvedCount}/{codes.length} coduri descifrate
          </button>
        </section>
      )}
      {isSubmitted && solvedCount === codes.length && <Notice tone="ok">🎉 Toate codurile au fost descifrate. Proba a fost trimisă.</Notice>}
    </>
  );
}

function CipherWord({ index, entry, state, locked, teamId, task, sub, total, solvedCount }) {
  const [text, setText] = useState(state?.text || '');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [error, setError] = useState('');
  const solved = state?.correct === true;

  async function check(e) {
    e.preventDefault();
    const compact = compactAnswer(text);
    if (!compact) return;
    setBusy(true);
    setWrong(false);
    setError('');
    try {
      // Allowed by the security rules only when the answer is right.
      await setDoc(doc(db, 'teams', teamId, 'checks', `cipher_${entry.key}`), {
        key: entry.key,
        text: compact,
        checkedAt: serverTimestamp(),
        by: auth.currentUser?.uid || null,
      });
      const allSolved = solvedCount + 1 >= total;
      await saveSubmission(teamId, task.id, sub, {
        answers: { words: { [entry.key]: { text, correct: true, attempts: increment(1) } } },
        ...(allSolved ? { status: 'submitted' } : {}),
      });
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setWrong(true);
        saveSubmission(teamId, task.id, sub, {
          answers: { words: { [entry.key]: { text, correct: false, attempts: increment(1) } } },
        }).catch(() => {});
      } else {
        setError(errorMessage(err));
      }
    }
    setBusy(false);
  }

  return (
    <form className={`card cipher-word ${solved ? 'cipher-word-done' : ''}`} onSubmit={check}>
      <div className="row between">
        <b>Codul {index + 1}</b>
        {solved && <span className="chip chip-ok">✓ Descifrat</span>}
      </div>
      <pre className="cipher" aria-label={entry.code}>
        {entry.code.split(' · ').map((group, i) => (
          <span key={i} className="cipher-group">
            {i > 0 && ' · '}
            <span style={{ whiteSpace: 'nowrap' }}>{group}</span>
          </span>
        ))}
      </pre>
      {solved ? (
        <p>
          Răspuns: <b>{state.text}</b>
        </p>
      ) : (
        <>
          <input
            value={text}
            disabled={locked}
            onChange={(e) => {
              setText(e.target.value);
              setWrong(false);
            }}
            placeholder="Cuvântul descifrat"
            aria-label={`Răspuns pentru codul ${index + 1}`}
            autoCapitalize="characters"
            autoComplete="off"
          />
          {wrong && <Notice tone="bad">Nu este corect. Mai încercați!</Notice>}
          {error && <Notice tone="bad">{error}</Notice>}
          {!locked && (
            <button className="btn btn-secondary" disabled={busy || !text.trim()}>
              {busy ? 'Se verifică...' : 'Verifică'}
            </button>
          )}
        </>
      )}
    </form>
  );
}
