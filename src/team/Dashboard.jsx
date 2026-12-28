import { Link } from 'react-router-dom';
import { useTeam } from './TeamContext.jsx';
import { ALL_TASKS, ZONES, QR_COUNT, isDone, teamZoneOrder } from '../data/zones.js';
import { ProgressBar } from '../components/ui.jsx';

export default function Dashboard() {
  const { team, teamId, submissions, unlocked, qrScans, config, view } = useTeam();
  const totalDone = ZONES.flatMap((z) => z.tasks).filter((t) => isDone(submissions[t.id])).length;
  const showQr = view.tasks.includes('obiective') && unlocked[2];

  return (
    <div className="stack-lg">
      <section className="card welcome">
        <h1>Salut, {team.name}!</h1>
        <p className="muted">
          Codul echipei: <b className="team-code-inline">{teamId}</b>. Dați-l colegilor ca să intre de pe telefoanele lor.
        </p>
        {view.label && (
          <p>
            Rolul tău în sat: <b>{view.label}</b>
          </p>
        )}
        <ProgressBar value={totalDone} max={ALL_TASKS.length} label="Probe trimise" />
      </section>

      {showQr && (
        <Link to="/proba/obiective" className="card qr-card">
          <div className="row between">
            <b>🔳 Coduri QR găsite</b>
            <span className="muted">Sat</span>
          </div>
          <ProgressBar value={Math.min(qrScans.length, QR_COUNT)} max={QR_COUNT} tone="ok" />
        </Link>
      )}

      <section className="stack">
        <h2 className="section-title">Zonele</h2>
        {teamZoneOrder(team).map((i, step, order) => {
          const zone = ZONES[i];
          const done = zone.tasks.filter((t) => isDone(submissions[t.id])).length;
          const open = unlocked[i];
          const content = (
            <>
              <div className="zone-icon">{open ? zone.icon : '🔒'}</div>
              <div className="zone-body">
                <div className="zone-step">Etapa {step + 1}</div>
                <h3>{zone.name}</h3>
                <p className="muted small">{open ? zone.blurb : config.autoUnlock !== false ? `Se deschide după ce terminați etapa ${step} (${ZONES[order[step - 1]]?.short}) sau când o deschid organizatorii.` : 'Zona va fi deschisă de organizatori.'}</p>
                <ProgressBar value={done} max={zone.tasks.length} tone={done === zone.tasks.length ? 'ok' : 'accent'} />
              </div>
            </>
          );
          return open ? (
            <Link key={zone.id} to={`/zona/${zone.id}`} className="card zone-card">
              {content}
            </Link>
          ) : (
            <div key={zone.id} className="card zone-card locked">
              {content}
            </div>
          );
        })}
      </section>
    </div>
  );
}
