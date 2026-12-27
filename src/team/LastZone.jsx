import { Link } from 'react-router-dom';
import { useTeam } from './TeamContext.jsx';
import { teamTargetOrder } from '../data/map.js';
import { Notice, StatusChip } from '../components/ui.jsx';

export default function LastZone({ zone }) {
  const { team, view, memberIndex, submissions } = useTeam();

  return (
    <div className="stack-lg">
      <Link to="/" className="back">← Zone</Link>
      <header>
        <h1>{view.label || zone.name}</h1>
        <p className="muted">{team.members[memberIndex]}</p>
      </header>
      {!view.label && <Notice>Așteaptă să primești un rol de la organizatori.</Notice>}
      {view.map && (
        <Link to="/harta" className="btn btn-primary btn-lg">
          🗺️ Deschide harta
        </Link>
      )}
      {view.clues && <Clues />}
      {zone.tasks
        .filter((t) => view.tasks.includes(t.id))
        .map((t) => (
          <Link key={t.id} to={`/proba/${t.id}`} className="card">
            <div className="row between wrap">
              <h3>
                {t.icon} {t.title}
              </h3>
              <StatusChip status={submissions[t.id]?.status} />
            </div>
          </Link>
        ))}
    </div>
  );
}

/** Indiciul următor apare după ce Căutătorul scanează codul QR de la ținta curentă. */
function Clues() {
  const { team, config, qrScans } = useTeam();
  const order = teamTargetOrder(team);
  const next = order.findIndex((i) => !qrScans.some((s) => s.index === i + 1));
  const shown = next === -1 ? order.length : next + 1;

  return (
    <div className="stack">
      {order.slice(0, shown).map((target, i) => (
        <div key={i} className={`card ${next === -1 || i < next ? 'hint-found' : ''}`}>
          <b>
            Indiciul {i + 1} {(next === -1 || i < next) && '✓'}
          </b>
          <p>{config.clues?.[target] || <span className="muted">Indiciul nu a fost adăugat încă.</span>}</p>
        </div>
      ))}
      {next === -1 && <Notice tone="ok">Ați ajuns în toate locurile! 🎉</Notice>}
    </div>
  );
}
