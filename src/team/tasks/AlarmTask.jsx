import { useEffect, useRef, useState } from 'react';
import { doc, increment, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase.js';
import { useTeam } from '../TeamContext.jsx';
import { saveSubmission } from '../submissions.js';
import { Notice } from '../../components/ui.jsx';
import { startAlarm, stopAlarm } from '../../lib/alarmSound.js';
import { errorMessage, formatDuration, toMillis } from '../../lib/utils.js';

const SNOOZE_SEC = 30;
const WRONG_WAIT_SEC = 30; // pauză după un cod greșit, ca să nu poată fi ghicit

export default function AlarmTask({ task, sub, locked }) {
  const { teamId, config } = useTeam();
  const activated = !!sub?.activatedAt;
  const disarmed = !!sub?.disarmedAt || sub?.answers?.correct === true;
  const [overlay, setOverlay] = useState(false);
  const [localStart, setLocalStart] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => () => stopAlarm(), []);

  async function activate() {
    setError('');
    try {
      await startAlarm(); // inside the click gesture so audio is allowed
      setLocalStart(Date.now());
      setOverlay(true);
      await saveSubmission(teamId, task.id, sub, { activatedAt: serverTimestamp(), answers: { attempts: 0, snoozes: 0 } });
    } catch (err) {
      stopAlarm();
      setOverlay(false);
      setError(errorMessage(err));
    }
  }

  async function resume() {
    await startAlarm();
    setOverlay(true);
  }

  if (disarmed) {
    const secs = sub?.answers?.durationSec;
    return (
      <section className="card stack center-text">
        <div className="big-emoji">✅</div>
        <h2>Alarmă dezarmată!</h2>
        <p>
          Cod introdus: <b className="mono">{sub?.answers?.code}</b>
        </p>
        {secs != null && <p className="muted">Timp: {formatDuration(secs)}</p>}
      </section>
    );
  }

  return (
    <>
      <section className="card stack">
        {error && <Notice tone="bad">{error}</Notice>}
        {!activated ? (
          <>
            <Notice tone="warn">Atenție: alarma este foarte zgomotoasă. Dați volumul la maximum!</Notice>
            <button className="btn btn-alarm btn-lg" disabled={locked} onClick={activate}>
              🚨 ACTIVEAZĂ ALARMA
            </button>
          </>
        ) : (
          <>
            <Notice tone="bad">Alarma este activă! Dezarmați-o cât mai repede.</Notice>
            <button className="btn btn-alarm btn-lg" onClick={resume}>
              Deschide panoul de dezarmare
            </button>
          </>
        )}
      </section>
      {overlay && (
        <AlarmOverlay
          task={task}
          sub={sub}
          teamId={teamId}
          hint={config.alarmHint}
          startMs={toMillis(sub?.activatedAt) || localStart || Date.now()}
          onClose={() => {
            stopAlarm();
            setOverlay(false);
          }}
          onMinimize={() => setOverlay(false)}
        />
      )}
    </>
  );
}

function AlarmOverlay({ task, sub, teamId, hint, startMs, onClose, onMinimize }) {
  const [code, setCode] = useState('');
  const [now, setNow] = useState(Date.now());
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [snoozeUntil, setSnoozeUntil] = useState(0);
  const [error, setError] = useState('');
  const [waitUntil, setWaitUntil] = useState(0);
  const subRef = useRef(sub);
  subRef.current = sub;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // Resume the siren when a snooze ends
  useEffect(() => {
    if (snoozeUntil && now >= snoozeUntil) {
      setSnoozeUntil(0);
      startAlarm();
    }
  }, [now, snoozeUntil]);

  const snoozing = snoozeUntil > now;

  function press(d) {
    if (busy) return;
    setError('');
    setCode((c) => (c.length < 4 ? c + d : c));
  }

  async function trySubmit() {
    if (code.length !== 4 || busy || waitUntil > now) return;
    setBusy(true);
    setError('');
    try {
      // Allowed by the security rules only if the code is correct.
      await setDoc(doc(db, 'teams', teamId, 'checks', 'alarm'), {
        code,
        checkedAt: serverTimestamp(),
        by: auth.currentUser?.uid || null,
      });
      stopAlarm();
      const durationSec = Math.round((Date.now() - startMs) / 1000);
      await saveSubmission(teamId, task.id, subRef.current, {
        disarmedAt: serverTimestamp(),
        answers: { code, correct: true, durationSec, attempts: increment(1) },
        status: 'submitted',
      });
      onClose();
    } catch (err) {
      if (err?.code === 'permission-denied') {
        setShake(true);
        setTimeout(() => setShake(false), 500);
        setError('Cod greșit!');
        setWaitUntil(Date.now() + WRONG_WAIT_SEC * 1000);
        saveSubmission(teamId, task.id, subRef.current, { answers: { attempts: increment(1), lastWrong: code } }).catch(() => {});
      } else {
        setError(errorMessage(err));
      }
      setCode('');
    }
    setBusy(false);
  }

  function snooze() {
    stopAlarm();
    setSnoozeUntil(Date.now() + SNOOZE_SEC * 1000);
    saveSubmission(teamId, task.id, subRef.current, { answers: { snoozes: increment(1) } }).catch(() => {});
  }

  return (
    <div className={`alarm-overlay ${snoozing ? 'snoozing' : ''}`}>
      <div className="alarm-head">
        <div className="alarm-kicker">⚠️ ALERTĂ EXTREMĂ · TREASURE HUNT BETEL</div>
        <h2>Alarma de lene a fost declanșată!</h2>
        <p>Introduceți codul de dezarmare din 4 cifre. Cifrele sunt sub codurile QR de la ținte.</p>
        {hint && <p className="alarm-hint">💡 {hint}</p>}
      </div>
      <div className="alarm-timer">{formatDuration((now - startMs) / 1000)}</div>
      <div className={`alarm-code ${shake ? 'shake' : ''}`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={code[i] ? 'filled' : ''}>
            {code[i] || '•'}
          </span>
        ))}
      </div>
      {error && <div className="alarm-error">{error}</div>}
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => press(d)}>
            {d}
          </button>
        ))}
        <button onClick={() => setCode((c) => c.slice(0, -1))} aria-label="Șterge">
          ⌫
        </button>
        <button onClick={() => press('0')}>0</button>
        <button className="keypad-ok" disabled={code.length !== 4 || busy || waitUntil > now} onClick={trySubmit}>
          {waitUntil > now ? Math.ceil((waitUntil - now) / 1000) : 'OK'}
        </button>
      </div>
      <div className="alarm-actions">
        <button className="btn btn-ghost-light" disabled={snoozing} onClick={snooze}>
          {snoozing ? `😴 Snooze... ${Math.ceil((snoozeUntil - now) / 1000)}s` : `😴 Snooze ${SNOOZE_SEC}s`}
        </button>
        <button className="btn btn-ghost-light" onClick={onMinimize}>
          Minimizează
        </button>
      </div>
    </div>
  );
}
