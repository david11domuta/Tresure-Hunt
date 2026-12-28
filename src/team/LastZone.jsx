import { Link } from 'react-router-dom';
import { useTeam } from './TeamContext.jsx';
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
