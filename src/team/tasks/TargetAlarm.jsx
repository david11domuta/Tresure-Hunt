import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase.js';
import { useTeam } from '../TeamContext.jsx';
import { Notice } from '../../components/ui.jsx';
import { startAlarm, stopAlarm } from '../../lib/alarmSound.js';
import { errorMessage, formatDuration } from '../../lib/utils.js';

/** Alarma unei ținte: întrebările apar după activare; răspunsurile (cifre) formează codul de oprire. */
export default function TargetAlarm({ target, canAnswer }) {
  const { teamId, config, alarmStarts } = useTeam();
  const questions = config.alarms?.[target]?.questions || [];
  const alarmId = `alarm_${target}`;
  const started = alarmStarts[alarmId];
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [waitUntil, setWaitUntil] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => {
      clearInterval(id);
      stopAlarm();
    };
  }, []);

  async function activate() {
    setError('');
    try {
      await startAlarm(); // direct din apăsare, ca telefonul să permită sunetul
      setOpen(true);
      // o singură dată, cu ora serverului; dacă alt telefon a pornit-o deja, regulile refuză scrierea
      if (!started) await setDoc(doc(db, 'teams', teamId, 'starts', alarmId), { at: serverTimestamp() }).catch(() => {});
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    let step = 'try';
    try {
      // regulile primesc un cod nou o dată la 30 de secunde pentru toată echipa
      await setDoc(doc(db, 'teams', teamId, 'tries', alarmId), { code, at: serverTimestamp() });
      step = 'check';
      // regulile permit scrierea doar dacă codul e corect
      await setDoc(doc(db, 'teams', teamId, 'checks', alarmId), { code, checkedAt: serverTimestamp(), by: auth.currentUser?.uid || null });
      stopAlarm();
    } catch (err) {
      if (err?.code !== 'permission-denied') return setError(errorMessage(err));
      setError(step === 'try' ? 'Echipa a încercat de curând. Mai așteptați puțin.' : 'Cod greșit!');
      if (step === 'check') setCode('');
      setWaitUntil(Date.now() + (step === 'try' ? 5000 : 30000));
    }
  }

  if (!questions.length) return <Notice tone="warn">Organizatorii nu au adăugat încă întrebările pentru această țintă.</Notice>;

  return (
    <>
      {error && !open && <Notice tone="bad">{error}</Notice>}
      {!open && (
        <button className="btn btn-alarm btn-lg" onClick={activate}>
          🚨 {started ? 'Deschide alarma' : 'ACTIVEAZĂ ALARMA'}
        </button>
      )}
      {open && (
        <div className="alarm-overlay alarm-live" style={{ justifyContent: 'flex-start' }}>
          <div className="alarm-beam" aria-hidden />
          <div className="alarm-siren" aria-hidden>🚨</div>
          <h2>Fă ceva cât încă mai e timp!</h2>
          {started && <div className="alarm-timer">{formatDuration((now - started) / 1000)}</div>}
          {!canAnswer && <p>Doar Descifratorul vede întrebările și poate opri alarma. Chemați-l!</p>}
          {canAnswer && (
            <>
          <ol style={{ textAlign: 'left' }}>
            {questions.map((q, i) => (
              <li key={i} style={{ marginBottom: 8, animationDelay: `${i * 0.25}s` }}>{q}</li>
            ))}
          </ol>
          <form className={`stack ${error ? 'shake' : ''}`} onSubmit={submit}>
            <input
              inputMode="numeric"
              aria-label="Codul de oprire"
              placeholder={`Cod din ${questions.length} cifre`}
              style={{ fontSize: 28, textAlign: 'center' }}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, questions.length))}
            />
            {error && <div className="alarm-error">{error}</div>}
            <button className="btn btn-primary btn-lg" disabled={code.length !== questions.length || waitUntil > now}>
              {waitUntil > now ? `Așteptați ${Math.ceil((waitUntil - now) / 1000)}s` : 'Oprește alarma'}
            </button>
          </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
