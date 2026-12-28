import { useRef, useState } from 'react';
import { useTeam } from '../TeamContext.jsx';
import { saveSubmission, submitTask, uploadSlotFile } from '../submissions.js';
import { MediaPreview, Notice, ProgressBar } from '../../components/ui.jsx';
import { errorMessage, formatBytes, getVideoDuration } from '../../lib/utils.js';

export default function UploadTask({ task, sub, locked }) {
  const { teamId, config } = useTeam();
  const files = sub?.files || {};
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const story = sub?.answers?.story || null;
  const needsStory = !!task.stories && !story;
  const required = task.slots.filter((s) => !s.optional);
  const allRequired = required.every((s) => files[s.id]) && !needsStory;
  const isSubmitted = sub?.status === 'submitted' || sub?.status === 'approved';
  const reference = task.referencePhoto ? config[task.referencePhoto.configKey] : null;

  async function run(fn) {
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
    <>
      {task.stories && (
        <section className="card stack">
          <h2 className="card-title">📖 Alegeți istorisirea</h2>
          {task.stories.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`story-option ${story === st.id ? 'selected' : ''}`}
              disabled={locked || busy}
              aria-pressed={story === st.id}
              onClick={() => story !== st.id && run(() => saveSubmission(teamId, task.id, sub, { answers: { story: st.id } }))}
            >
              <input type="radio" readOnly checked={story === st.id} tabIndex={-1} aria-hidden />
              <span>
                <b>{st.title}</b>
                <br />
                <span className="small muted">{st.text}</span>
              </span>
            </button>
          ))}
        </section>
      )}

      {task.referencePhoto && (
        <section className="card stack">
          <h2 className="card-title">{task.referencePhoto.label}</h2>
          {reference?.url ? (
            <a href={reference.url} target="_blank" rel="noreferrer">
              <img className="media" src={reference.url} alt={task.referencePhoto.label} />
            </a>
          ) : (
            <p className="muted small">Fotografia-model va fi afișată aici de organizatori.</p>
          )}
        </section>
      )}

      <section className="stack">
        {task.slots.map((slot, i) => {
          const prevMissing = task.sequential && task.slots.slice(0, i).some((s) => !files[s.id]);
          const slotRef = slot.referenceIndex != null ? config.objectives?.[slot.referenceIndex] : null;
          return (
            <FileSlot
              key={slot.id}
              teamId={teamId}
              task={task}
              slot={slot}
              sub={sub}
              file={files[slot.id]}
              disabled={locked || prevMissing}
              lockedReason={prevMissing ? slot.lockedHint || 'Încărcați întâi fișierul anterior.' : null}
              reference={slotRef?.url ? slotRef : null}
              referenceMissing={slot.referenceIndex != null && !slotRef?.url}
            />
          );
        })}
      </section>

      {!locked && (
        <section className="card stack">
          {error && <Notice tone="bad">{error}</Notice>}
          {isSubmitted ? (
            <Notice tone="ok">
              Proba a fost trimisă. Puteți încă înlocui fișierele până la validare; organizatorii văd mereu ultima variantă.
            </Notice>
          ) : (
            <>
              <button className="btn btn-primary btn-lg" disabled={!allRequired || busy} onClick={() => run(() => submitTask(teamId, task.id))}>
                {busy ? 'Se trimite...' : 'Trimite proba ✓'}
              </button>
              {!allRequired && (
                <p className="muted small center-text">
                  {needsStory ? 'Alegeți istorisirea și încărcați fișierele obligatorii ca să puteți trimite.' : 'Încărcați toate fișierele obligatorii ca să puteți trimite.'}
                </p>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}

export function FileSlot({ teamId, task, slot, sub, file, disabled, lockedReason, reference, referenceMissing }) {
  const inputRef = useRef(null);
  const uploadTaskRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const accept = slot.accept === 'video' ? 'video/*' : 'image/*';

  async function onPick(e) {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setError('');
    setWarning('');
    const kind = picked.type.split('/')[0];
    if (picked.type && kind !== slot.accept) {
      setError(slot.accept === 'video' ? 'Alegeți un fișier video.' : 'Alegeți o fotografie.');
      return;
    }
    if (slot.maxDurationSec) {
      const dur = await getVideoDuration(picked);
      if (dur && dur > slot.maxDurationSec + 2) {
        setWarning(`Atenție: videoclipul are ${Math.round(dur)} secunde (limita este ${slot.maxDurationSec}). Îl încărcăm, dar s-ar putea depuncta.`);
      }
    }
    setProgress(0);
    try {
      const info = await uploadSlotFile({
        teamId,
        taskId: task.id,
        slotId: slot.id,
        file: picked,
        onProgress: setProgress,
        onTask: (t) => (uploadTaskRef.current = t),
      });
      await saveSubmission(teamId, task.id, sub, { files: { [slot.id]: info } });
    } catch (err) {
      setError(errorMessage(err));
    }
    setProgress(null);
    uploadTaskRef.current = null;
  }

  const uploading = progress !== null;

  return (
    <div className={`card slot ${file ? 'slot-done' : ''} ${disabled && !file ? 'slot-locked' : ''}`}>
      <div className="row between">
        <h3 className="slot-title">
          {slot.letter ? <span className="letter-badge">{slot.letter}</span> : slot.accept === 'video' ? '🎬 ' : '📷 '}
          {slot.label}
          {slot.optional && <span className="muted small"> (opțional)</span>}
        </h3>
        {file && <span className="chip chip-ok">✓</span>}
      </div>
      {slot.hint && <p className="muted small">{slot.hint}</p>}

      {reference && (
        <figure className="reference">
          <img src={reference.url} alt={`Obiectivul ${slot.referenceIndex + 1}`} />
          {reference.caption && <figcaption>{reference.caption}</figcaption>}
        </figure>
      )}
      {referenceMissing && <Notice tone="warn">Poza de referință nu a fost încă adăugată de organizatori.</Notice>}

      {file && <MediaPreview file={file} />}
      {file && <p className="muted small">{file.name} · {formatBytes(file.size)}</p>}

      {uploading && (
        <div className="stack-sm">
          <ProgressBar value={Math.round(progress * 100)} max={100} label="Se încarcă..." />
          <button className="btn btn-ghost btn-sm" onClick={() => uploadTaskRef.current?.cancel()}>
            Anulează
          </button>
        </div>
      )}
      {warning && <Notice tone="warn">{warning}</Notice>}
      {error && <Notice tone="bad">{error}</Notice>}
      {lockedReason && !file && <p className="muted small">🔒 {lockedReason}</p>}

      {!uploading && !disabled && (
        <>
          <input ref={inputRef} type="file" accept={accept} hidden onChange={onPick} />
          <button className={`btn ${file ? 'btn-ghost' : 'btn-secondary'}`} onClick={() => inputRef.current?.click()}>
            {file ? 'Înlocuiește' : slot.accept === 'video' ? 'Filmează / alege video' : 'Fă o poză / alege imagine'}
          </button>
        </>
      )}
    </div>
  );
}
