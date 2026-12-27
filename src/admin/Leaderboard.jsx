import { useState } from 'react';
import { useAdminData } from './AdminData.jsx';
import { Logo } from '../components/ui.jsx';
import { ALL_TASKS, QR_COUNT } from '../data/zones.js';

export default function Leaderboard() {
  const { teams, stats } = useAdminData();
  const [big, setBig] = useState(false);
  const ranked = [...teams]
    .map((t) => ({ ...t, ...stats[t.id] }))
    .sort((a, b) => b.points - a.points || b.done - a.done || a.name.localeCompare(b.name));

  const table = (
    <ol className={`leaderboard ${big ? 'leaderboard-big' : ''}`}>
      {ranked.map((t, i) => (
        <li key={t.id} className={i < 3 ? `top top-${i + 1}` : ''}>
          <span className="rank">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</span>
          <span className="lb-name">{t.name}</span>
          <span className="lb-meta muted">
            {t.done}/{ALL_TASKS.length} probe · QR {t.qr}/{QR_COUNT}
          </span>
          <span className="lb-points">{t.points}</span>
        </li>
      ))}
    </ol>
  );

  if (big) {
    return (
      <div className="bigscreen" onDoubleClick={() => setBig(false)}>
        <Logo />
        <h1>Clasament</h1>
        {table}
        <button className="btn btn-ghost-light btn-sm bigscreen-close" onClick={() => setBig(false)}>
          Închide
        </button>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <div className="row between wrap">
        <h1>Clasament</h1>
        <button className="btn btn-secondary btn-sm" onClick={() => setBig(true)}>
          🖥 Mod ecran mare
        </button>
      </div>
      <p className="muted small">Punctele probelor validate, plus punctele pentru fiecare țintă scanată.</p>
      {table}
    </div>
  );
}
