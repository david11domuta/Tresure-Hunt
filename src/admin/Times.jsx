import { useEffect, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { useAdminData } from './AdminData.jsx';
import { saveConfig } from './actions.js';
import { ZONES, isDone, teamZoneOrder } from '../data/zones.js';
import { errorMessage, formatDuration, toMillis } from '../lib/utils.js';

/** Cronometre doar pentru organizatori: o etapă se termină când echipa trimite ultima ei probă. */
export default function Times() {
  const { teams, byTeam, config } = useAdminData();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const start = toMillis(config.startedAt);
  const save = (startedAt, question) => confirm(question) && saveConfig({ startedAt }).catch((e) => alert(errorMessage(e)));

  function stages(team) {
    let from = start;
    return teamZoneOrder(team).map((zi) => {
      const zone = ZONES[zi];
      const subs = zone.tasks.map((t) => byTeam[team.id]?.[t.id]);
      if (!from) return { zone, text: '–' };
      const done = subs.every(isDone);
      const end = done ? Math.max(...subs.map((s) => toMillis(s.submittedAt) || now)) : now;
      const sec = Math.max(0, end - from) / 1000;
      from = done ? end : null;
      return { zone, done, text: formatDuration(sec), sec };
    });
  }

  return (
    <div className="stack-lg">
      <h1>Timpi pe etape</h1>
      <div className="row gap">
        {!start ? (
          <button className="btn btn-primary btn-lg" onClick={() => save(serverTimestamp(), 'Pornesc cronometrele pentru toate echipele?')}>
            ▶ Start
          </button>
        ) : (
          <button className="btn btn-ghost btn-sm" onClick={() => save(null, 'Ștergeți startul? Toți timpii se pierd de pe ecran.')}>
            Resetează
          </button>
        )}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Echipă</th>
              {ZONES.map((_, i) => (
                <th key={i}>Etapa {i + 1}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((t) => {
              const list = stages(t);
              return (
                <tr key={t.id}>
                  <td><b>{t.name}</b></td>
                  {list.map((s) => (
                    <td key={s.zone.id}>
                      <div className="small muted">{s.zone.short}</div>
                      {s.text} {s.sec != null && (s.done ? '✓' : '⏱')}
                    </td>
                  ))}
                  <td>{start ? formatDuration(list.reduce((a, s) => a + (s.sec || 0), 0)) : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
