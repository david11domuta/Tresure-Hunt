import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { qrLabel } from '../data/zones.js';
import { useTeam } from './TeamContext.jsx';
import { registerQrScan } from './qr.js';
import { Notice, Spinner } from '../components/ui.jsx';
import { errorMessage } from '../lib/utils.js';

/** Opened when a QR code is scanned with the phone's own camera app. */
export default function QrLanding() {
  const { code } = useParams();
  const { teamId, qrScans } = useTeam();
  const [result, setResult] = useState(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current || !teamId) return;
    ran.current = true;
    registerQrScan({ teamId, payload: code, qrScans })
      .then(setResult)
      .catch((err) => setResult({ status: 'error', message: errorMessage(err) }));
  }, [teamId, code, qrScans]);

  return (
    <div className="stack-lg center-text">
      {!result && <Spinner label="Se verifică codul QR..." />}
      {result?.status === 'ok' && (
        <>
          <div className="big-emoji">🎉</div>
          <h1>Codul {qrLabel(result.index)} a fost găsit!</h1>
        </>
      )}
      {result?.status === 'duplicate' && <Notice>Codul {qrLabel(result.index)} era deja scanat de echipa voastră.</Notice>}
      {result?.status === 'invalid' && <Notice tone="bad">Acesta nu este un cod QR valid al jocului.</Notice>}
      {result?.status === 'error' && <Notice tone="bad">{result.message}</Notice>}
      {result && (
        <Link to="/proba/obiective" className="btn btn-primary btn-lg">
          Vezi fotografia de recreat
        </Link>
      )}
    </div>
  );
}
