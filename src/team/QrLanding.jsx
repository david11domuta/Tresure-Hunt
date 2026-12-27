import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTeam } from './TeamContext.jsx';
import { registerQrScan } from './qr.js';
import { Notice, Spinner } from '../components/ui.jsx';
import { errorMessage } from '../lib/utils.js';

/** Opened when a QR code is scanned with the phone's own camera app. */
export default function QrLanding() {
  const { code } = useParams();
  const { teamId, qrScans, submissions } = useTeam();
  const [result, setResult] = useState(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current || !teamId) return;
    ran.current = true;
    registerQrScan({ teamId, payload: code, qrScans, sub: submissions.qr })
      .then(setResult)
      .catch((err) => setResult({ status: 'error', message: errorMessage(err) }));
  }, [teamId, code, qrScans, submissions.qr]);

  return (
    <div className="stack-lg center-text">
      {!result && <Spinner label="Se verifică codul QR..." />}
      {result?.status === 'ok' && (
        <>
          <div className="big-emoji">🎉</div>
          <h1>Codul #{result.index} a fost găsit!</h1>
        </>
      )}
      {result?.status === 'duplicate' && <Notice>Codul #{result.index} era deja scanat de echipa voastră.</Notice>}
      {result?.status === 'invalid' && <Notice tone="bad">Acesta nu este un cod QR valid al jocului.</Notice>}
      {result?.status === 'error' && <Notice tone="bad">{result.message}</Notice>}
      {result && (
        <Link to="/proba/qr" className="btn btn-primary btn-lg">
          Vezi progresul codurilor QR
        </Link>
      )}
    </div>
  );
}
