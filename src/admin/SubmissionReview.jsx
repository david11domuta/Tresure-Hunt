import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MediaPreview, Notice, StatusChip } from '../components/ui.jsx';
import { QR_COUNT, TASKS_BY_ID, ZONES } from '../data/zones.js';
import { compactAnswer, errorMessage, formatDuration, formatTime } from '../lib/utils.js';
import { useAdminData } from './AdminData.jsx';
import { resetSubmission, reviewSubmission } from './actions.js';

const DEFAULT_POINTS = 10;

/** Card showing one team's work on one task, with review controls. */
export default function SubmissionReview({ team, taskId, sub, showTeam = false }) {
  const task = TASKS_BY_ID[taskId];
  const { secret, config, qrScans } = useAdminData();
  const [points, setPoints] = useState(sub?.points ?? '');
  const [feedback, setFeedback] = useState(sub?.feedback ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPoints(sub?.points ?? '');
    setFeedback(sub?.feedback ?? '');
  }, [sub?.points, sub?.feedback]);

  const suggested = suggestPoints(task, sub, team, secret, qrScans);

  async function act(fn) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  }

  return (
    <div className={`card review review-${sub?.status || 'none'}`}>
      <div className="row between wrap">
        <div>
          {showTeam && (
            <Link to={`/admin/echipa/${team.id}`} className="review-team">
              {team.name}
            </Link>
          )}
          <h3>
            <span className="muted">Z{task.zoneIndex + 1} · </span>
            {task.title}
          </h3>
        </div>
        <StatusChip status={sub?.status} />
      </div>

      {!sub ? (
        <p className="muted small">Nimic trimis încă.</p>
      ) : (
        <>
          <p className="muted small">
            Actualizat {formatTime(sub.updatedAt)}
            {sub.submittedAt ? ` · trimis ${formatTime(sub.submittedAt)}` : ''}
          </p>
          <Details task={task} sub={sub} team={team} secret={secret} config={config} qrScans={qrScans} />

          <div className="review-controls">
            <label className="field inline">
              <span>Puncte</span>
              <input type="number" inputMode="numeric" value={points} placeholder={String(suggested ?? DEFAULT_POINTS)} onChange={(e) => setPoints(e.target.value)} />
            </label>
            <label className="field grow">
              <span>Mesaj pentru echipă</span>
              <input value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="opțional" />
            </label>
          </div>
          {error && <Notice tone="bad">{error}</Notice>}
          <div className="row wrap gap">
            <button
              className="btn btn-ok btn-sm"
              disabled={busy}
              onClick={() =>
                act(() => reviewSubmission(team.id, taskId, { status: 'approved', points: points === '' ? suggested ?? DEFAULT_POINTS : points, feedback }))
              }
            >
              ✓ Validează
            </button>
            <button className="btn btn-bad btn-sm" disabled={busy} onClick={() => act(() => reviewSubmission(team.id, taskId, { status: 'rejected', feedback }))}>
              ✕ De refăcut
            </button>
            {sub.status === 'approved' || sub.status === 'rejected' ? (
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(() => reviewSubmission(team.id, taskId, { status: 'submitted', feedback }))}>
                Anulează verificarea
              </button>
            ) : null}
            <button
              className="btn btn-ghost btn-sm danger"
              disabled={busy}
              onClick={() => confirm(`Ștergeți tot ce a trimis ${team.name} la „${task.title}”? Echipa va lua proba de la capăt.`) && act(() => resetSubmission(team.id, taskId))}
            >
              Resetează proba
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Details({ task, sub, team, secret, config, qrScans }) {
  const a = sub.answers || {};

  if (task.type === 'upload' || task.type === 'targets') {
    const story = task.stories?.find((st) => st.id === a.story);
    return (
      <div className="stack-sm">
        {task.stories && (
          <p>
            Istorisirea aleasă: <b>{story ? story.title : '– (nealeasă)'}</b>
          </p>
        )}
        <div className="review-files">
          {task.slots.map((slot) => {
            const f = sub.files?.[slot.id];
            return (
              <div key={slot.id} className="review-file">
                <div className="small">
                  <b>{slot.label}</b>
                </div>
                {f ? (
                  <>
                    <MediaPreview file={f} />
                    <a className="small" href={f.url} target="_blank" rel="noreferrer" download>
                      Descarcă
                    </a>
                  </>
                ) : (
                  <div className="muted small">{slot.optional ? '(opțional) lipsă' : 'lipsă'}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (task.type === 'quotes') {
    return (
      <table className="table">
        <thead>
          <tr>
            <th>Citat arătat</th>
            <th>Răspuns echipă</th>
            <th>Corect</th>
          </tr>
        </thead>
        <tbody>
          {(config.quotes || []).map((quote, i) => (
            <tr key={i}>
              <td>{quote}</td>
              <td>{a.texts?.[i] || '–'}</td>
              <td>{secret.quoteAnswers?.[i] || '?'}</td>
            </tr>
          ))}
          {(config.audios || []).map((x, i) => x.url && (
            <tr key={`a${i}`}>
              <td>Audio {i + 1}</td>
              <td>{a.texts?.[`a${i}`] || '–'}</td>
              <td>{secret.audioAnswers?.[i] || '?'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  if (task.type === 'cipher') {
    const right = (key, text) => !!text && compactAnswer(text) === secret.cipherAnswers?.[key];
    const words = a.words || {};
    const names = Object.fromEntries((secret.cipherWords || []).map((w) => [w.key, w.name]));
    return (
      <table className="table">
        <thead>
          <tr>
            <th>Cod</th>
            <th>Corect</th>
            <th>Răspuns echipă</th>
            <th>Încercări</th>
          </tr>
        </thead>
        <tbody>
          {(team.cipherCodes || []).map((c) => {
            const w = words[c.key] || {};
            return (
              <tr key={c.key}>
                <td className="mono small">{c.code}</td>
                <td>{names[c.key] || '?'}</td>
                <td>
                  {w.text || '–'} {right(c.key, w.text) ? '✅' : w.text ? '❌' : ''}
                </td>
                <td>{w.attempts || 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  if (task.type === 'alarm') {
    return (
      <div className="stack-sm">
        <p>
          Cod: <b className="mono">{a.code || a.lastWrong || '–'}</b> {a.correct ? '✅ dezarmată' : '⏳ nedezarmată'}
        </p>
        <p className="muted small">
          Activată {formatTime(sub.activatedAt)} · timp {formatDuration(a.durationSec)} · încercări {a.attempts || 0} · snooze {a.snoozes || 0}
        </p>
      </div>
    );
  }

  if (task.type === 'qr') {
    const scans = qrScans.filter((q) => q.teamId === team.id).sort((x, y) => x.index - y.index);
    return (
      <div className="stack-sm">
        <p>
          <b>
            {new Set(scans.map((s) => s.index)).size}/{QR_COUNT}
          </b>{' '}
          coduri găsite
        </p>
        <p className="muted small">{scans.map((s) => `#${s.index} la ${formatTime(s.scannedAt)}`).join(' · ') || '–'}</p>
      </div>
    );
  }
  return null;
}

/** Automatic point suggestion for tasks with checkable answers. */
function suggestPoints(task, sub, team, secret, qrScans) {
  if (!sub) return null;
  const a = sub.answers || {};
  if (task.type === 'quotes') {
    return (secret.quoteAnswers || []).filter((c, i) => c && compactAnswer(a.texts?.[i] || '') === compactAnswer(c)).length * 2
      + (secret.audioAnswers || []).filter((c, i) => c && compactAnswer(a.texts?.[`a${i}`] || '') === compactAnswer(c)).length * 2;
  }
  if (task.type === 'cipher') {
    return (team.cipherCodes || []).filter((c) => compactAnswer(a.words?.[c.key]?.text || '') === secret.cipherAnswers?.[c.key]).length * 2;
  }
  if (task.type === 'alarm') return a.correct ? 10 : 0;
  if (task.type === 'qr') return new Set(qrScans.filter((q) => q.teamId === team.id).map((q) => q.index)).size * 2;
  return null;
}

export const ZONE_NAMES = ZONES.map((z) => z.name);
