import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAdminData } from './AdminData.jsx';
import { saveConfig } from './actions.js';
import ZoneOrderSelect from './ZoneOrderSelect.jsx';
import TargetOrderSelect from './TargetOrderSelect.jsx';
import { Notice } from '../components/ui.jsx';
import { QR_COUNT, ROLES, ZONES, isDone, zoneUnlockState } from '../data/zones.js';
import { errorMessage, toMillis } from '../lib/utils.js';

export default function Overview() {
  const { teams, stats, byTeam, claims, config } = useAdminData();
  const sorted = [...teams].sort((a, b) => (toMillis(a.createdAt) || 0) - (toMillis(b.createdAt) || 0));

  return (
    <div className="stack-lg">
      <div className="row between wrap">
        <h1>Echipe ({teams.length})</h1>
        <p className="muted small">Actualizare în timp real</p>
      </div>
      <GameGate open={config.gameOpen === true} />
      <ZoneControl config={config} />
      {teams.length === 0 && <p className="muted">Nicio echipă înregistrată încă.</p>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Echipă</th>
              <th>Cod</th>
              <th>Membri (📱 = are telefon)</th>
              <th>Traseu</th>
              <th>Ținte</th>
              {ZONES.map((z) => (
                <th key={z.id}>{z.short}</th>
              ))}
              <th>QR</th>
              <th>De verificat</th>
              <th>Puncte</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => {
              const s = stats[t.id];
              const subs = byTeam[t.id] || {};
              const unlocked = zoneUnlockState(t, subs, config);
              return (
                <tr key={t.id}>
                  <td>
                    <Link to={`/admin/echipa/${t.id}`}>
                      <b>{t.name}</b>
                    </Link>
                    {!(t.cipherCodes || []).length && <div className="chip chip-warn">fără coduri</div>}
                  </td>
                  <td className="mono">{t.id}</td>
                  <td className="small">
                    {(t.members || []).map((name, i) => (
                      <div key={i} style={{ whiteSpace: 'nowrap' }}>
                        {claims[t.id]?.[i] ? '📱' : '▫️'} {name} · {ROLES[t.roles?.[i]]?.label || 'fără rol'}
                      </div>
                    ))}
                  </td>
                  <td>
                    <ZoneOrderSelect team={t} />
                  </td>
                  <td>
                    <TargetOrderSelect team={t} />
                  </td>
                  {ZONES.map((z, i) => {
                    const done = z.tasks.filter((task) => isDone(subs[task.id])).length;
                    return (
                      <td key={z.id} className={unlocked[i] ? '' : 'muted'}>
                        {unlocked[i] ? `${done}/${z.tasks.length}` : '🔒'}
                      </td>
                    );
                  })}
                  <td>
                    {s.qr}/{QR_COUNT}
                  </td>
                  <td>{s.pending > 0 ? <span className="badge">{s.pending}</span> : '–'}</td>
                  <td>
                    <b>{s.points}</b>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Cât timp jocul e închis, telefoanele echipelor arată doar pagina de așteptare. */
function GameGate({ open }) {
  function toggle() {
    if (!confirm(open ? 'Închideți jocul? Echipele revin la pagina de așteptare.' : 'Dați drumul jocului pentru toate echipele?')) return;
    saveConfig({ gameOpen: !open }).catch((err) => alert(errorMessage(err)));
  }
  return (
    <section className="card stack">
      <h2 className="card-title">{open ? '🔓 Jocul este deschis' : '⏳ Echipele așteaptă'}</h2>
      <button className={`btn btn-lg ${open ? 'btn-ghost' : 'btn-primary'}`} onClick={toggle}>
        {open ? 'Închide jocul' : 'Dă drumul jocului'}
      </button>
    </section>
  );
}

/** Open stages for all teams at once. Each team's stage 1/2/3 is set by its own route. */
function ZoneControl({ config }) {
  const openZone = Number(config.openZone) || 0;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function setOpen(index) {
    const msg =
      index > openZone
        ? `Deschideți etapa ${index + 1} pentru toate echipele?`
        : `Închideți etapa ${openZone + 1} pentru toate echipele?`;
    if (!confirm(msg)) return;
    setBusy(true);
    setError('');
    try {
      await saveConfig({ openZone: index });
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  }

  return (
    <section className="card stack zone-control">
      <h2 className="card-title">Etape deschise pentru toate echipele</h2>
      <div className="zone-steps">
        {ZONES.map((z, i) => {
          const isOpen = i <= openZone;
          return (
            <div key={z.id} className={`zone-step-card ${isOpen ? 'open' : ''}`}>
              <b>Etapa {i + 1}</b>
              <div className="small">{isOpen ? '🔓 Deschisă' : '🔒 Închisă'}</div>
              {i > 0 &&
                (isOpen ? (
                  i === openZone && (
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(i - 1)}>
                      Închide
                    </button>
                  )
                ) : (
                  <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => setOpen(i)}>
                    Deschide pentru toți
                  </button>
                ))}
            </div>
          );
        })}
      </div>
      <p className="muted small">
        {config.autoUnlock !== false
          ? 'Deblocare automată activă: o echipă trece singură în zona următoare când trimite toate probele zonei curente (se poate opri din Setări).'
          : 'Deblocare automată oprită: zonele se deschid doar de aici.'}
      </p>
      {error && <Notice tone="bad">{error}</Notice>}
    </section>
  );
}
