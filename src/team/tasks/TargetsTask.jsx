import { useCallback, useEffect, useState } from 'react';
import { useTeam } from '../TeamContext.jsx';
import { registerQrScan } from '../qr.js';
import { submitTask } from '../submissions.js';
import { currentTarget, teamTargetOrder } from '../../data/map.js';
import { MediaPreview, Notice, ProgressBar } from '../../components/ui.jsx';
import { errorMessage } from '../../lib/utils.js';
import { FileSlot } from './UploadTask.jsx';
import TargetAlarm from './TargetAlarm.jsx';
import QrScanner from './QrScanner.jsx';

/** Ținta curentă: scanați codul QR → apare poza → încărcați recrearea → urmează ținta următoare. */
export default function TargetsTask({ task, sub, locked }) {
  const { teamId, team, qrScans, config, memberIndex, alarmStops } = useTeam();
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState(null);
  const files = sub?.files || {};
  const current = currentTarget(team, files);
  const done = teamTargetOrder(team).filter((i) => files[`o${i + 1}`]);
  const has = (n) => qrScans.some((s) => s.index === n);
  const alarmScanned = has(current + 5);
  const stopped = alarmStops[`alarm_${current}`] != null;
  const scanned = has(current + 1);
  const reference = config.objectives?.[current];
  const role = team.roles?.[memberIndex];
  const canScan = role === 'cautator';
  const canPhoto = role === 'fotograf';

  useEffect(() => {
    if (current === undefined && sub?.status === 'in_progress') submitTask(teamId, task.id).catch((e) => setMessage(errorMessage(e)));
  }, [current, sub?.status, teamId, task.id]);

  const onResult = useCallback(
    async (text) => {
      setScanning(false);
      try {
        const r = await registerQrScan({ teamId, payload: text, qrScans });
        setMessage(r.status === 'invalid' ? 'Acesta nu este un cod QR al jocului.' : r.index !== current + 1 && r.index !== current + 5 ? 'Acesta este codul altei ținte.' : null);
      } catch (err) {
        setMessage(errorMessage(err));
      }
    },
    [teamId, qrScans, current]
  );

  return (
    <>
      <ProgressBar value={done.length} max={task.slots.length} label="Ținte terminate" tone="ok" />
      {message && <Notice tone="warn">{message}</Notice>}
      {current === undefined && <Notice tone="ok">Ați terminat toate țintele! 🎉</Notice>}
      {current !== undefined && !locked && (!alarmScanned || (stopped && !scanned)) && canScan && (
        <button className="btn btn-primary btn-lg" onClick={() => setScanning(true)}>
          📷 Scanează codul {current + 1}.{alarmScanned ? '2 (poza)' : '1 (alarma)'}
        </button>
      )}
      {current !== undefined && !canScan && (!alarmScanned || (stopped && !(canPhoto && scanned))) && (
        <Notice>Așteptați: cel cu rolul Scanare QR scanează codul.</Notice>
      )}
      {current !== undefined && alarmScanned && !stopped && (
        <TargetAlarm key={current} target={current} canAnswer={role === 'descifrator'} />
      )}
      {current !== undefined && stopped && scanned && canPhoto && (
        <FileSlot
          key={current}
          teamId={teamId}
          task={task}
          slot={task.slots[current]}
          sub={sub}
          disabled={locked || !reference?.url}
          reference={reference?.url ? reference : null}
          referenceMissing={!reference?.url}
        />
      )}
      {current !== undefined && stopped && scanned && canScan && (
        <section className="card stack">
          <b>Fotograful face și încarcă poza aceasta:</b>
          {reference?.url && <img className="media" src={reference.url} alt="Fotografia de recreat" />}
        </section>
      )}
      {done.map((i) => (
        <div key={i} className="card slot-done">
          <b>✓ {task.slots[i].label}</b>
          <MediaPreview file={files[`o${i + 1}`]} />
        </div>
      ))}
      {scanning && <QrScanner onResult={onResult} onClose={() => setScanning(false)} />}
    </>
  );
}
