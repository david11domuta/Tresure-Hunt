import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAdminData } from './AdminData.jsx';
import { APP_URL } from '../firebase.js';
import { qrLabel } from '../data/zones.js';

export default function QrPrint() {
  const { secret } = useAdminData();
  const tokens = secret.qrTokens || [];
  const [images, setImages] = useState({});

  useEffect(() => {
    let alive = true;
    Promise.all(
      tokens.map(async (t) => [t.index, await QRCode.toDataURL(`${APP_URL}/qr/${t.index}-${t.token}`, { width: 600, margin: 2, errorCorrectionLevel: 'M' })])
    ).then((pairs) => alive && setImages(Object.fromEntries(pairs)));
    return () => {
      alive = false;
    };
  }, [JSON.stringify(tokens)]);

  return (
    <div className="stack-lg">
      <div className="row between wrap no-print">
        <Link to="/admin/setari" className="back">
          ← Setări
        </Link>
        <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
          🖨 Printează
        </button>
      </div>
      {tokens.length === 0 && <p className="muted">Generați întâi codurile din Setări.</p>}
      <p className="muted small no-print">Foaia „Cod #n” se pune la ținta n.</p>
      <div className="qr-print-grid">
        {[...tokens].sort((a, b) => qrLabel(a.index).localeCompare(qrLabel(b.index))).map((t) => (
          <div key={t.token} className="qr-print">
            <div className="qr-print-title">TREASURE HUNT BETEL</div>
            {images[t.index] && <img src={images[t.index]} alt={`QR ${t.index}`} />}
            <div className="qr-print-num">
              Codul {qrLabel(t.index)} · {t.index > 4 ? 'alarma' : 'poza'}
            </div>
            <div className="qr-print-sub">Scanați din aplicația jocului</div>
          </div>
        ))}
      </div>
    </div>
  );
}
