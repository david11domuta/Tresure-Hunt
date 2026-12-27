import { useCallback, useState } from 'react';
import { useTeam } from '../TeamContext.jsx';
import { registerQrScan } from '../qr.js';
import { submitTask } from '../submissions.js';
import { QR_COUNT } from '../../data/zones.js';
import { Notice, ProgressBar } from '../../components/ui.jsx';
import { errorMessage } from '../../lib/utils.js';
import QrScanner from './QrScanner.jsx';

export default function QrTask({ task, sub, locked }) {
  const { teamId, qrScans, config } = useTeam();
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState(null);
  const found = new Set(qrScans.map((s) => s.index));
  const hints = config.qrHints || [];
  const isSubmitted = sub?.status === 'submitted' || sub?.status === 'approved';

  const onResult = useCallback(
    async (text) => {
      setScanning(false);
      try {
        const r = await registerQrScan({ teamId, payload: text, qrScans, sub });
        if (r.status === 'ok') setMessage({ tone: 'ok', text: `🎉 Codul #${r.index} a fost găsit!` });
        else if (r.status === 'duplicate') setMessage({ tone: 'info', text: `Codul #${r.index} era deja scanat.` });
        else setMessage({ tone: 'bad', text: 'Acesta nu este un cod QR al jocului.' });
      } catch (err) {
        setMessage({ tone: 'bad', text: errorMessage(err) });
      }
    },
    [teamId, qrScans, sub]
  );

  return (
    <>
      <section className="card stack">
        <ProgressBar value={Math.min(found.size, QR_COUNT)} max={QR_COUNT} label="Coduri găsite" tone="ok" />
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        {!locked && (
          <button className="btn btn-primary btn-lg" onClick={() => setScanning(true)}>
            📷 Scanează cod QR
          </button>
        )}
      </section>

      <section className="stack">
        {Array.from({ length: QR_COUNT }, (_, i) => i + 1).map((n) => (
          <div key={n} className={`card hint ${found.has(n) ? 'hint-found' : ''}`}>
            <div className="hint-num">{found.has(n) ? '✓' : n}</div>
            <div>
              <b>Codul #{n}</b>
              <p className="small">{hints[n - 1] || <span className="muted">Indiciul va fi adăugat de organizatori.</span>}</p>
            </div>
          </div>
        ))}
      </section>

      {!locked && !isSubmitted && found.size > 0 && found.size < QR_COUNT && (
        <section className="card stack">
          <button
            className="btn btn-ghost"
            onClick={() => {
              if (confirm(`Ați găsit ${found.size} din ${QR_COUNT} coduri. Trimiteți proba așa?`)) submitTask(teamId, task.id);
            }}
          >
            Trimite proba cu {found.size}/{QR_COUNT} coduri
          </button>
        </section>
      )}

      {scanning && <QrScanner onResult={onResult} onClose={() => setScanning(false)} />}
    </>
  );
}
