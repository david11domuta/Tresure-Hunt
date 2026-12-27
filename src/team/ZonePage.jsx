import { Link, Navigate, useParams } from 'react-router-dom';
import { useTeam } from './TeamContext.jsx';
import { ZONES, teamZoneOrder } from '../data/zones.js';
import { StatusChip } from '../components/ui.jsx';
import LastZone from './LastZone.jsx';

export default function ZonePage() {
  const { zoneId } = useParams();
  const { team, submissions, unlocked } = useTeam();
  const zi = ZONES.findIndex((z) => z.id === zoneId);
  if (zi < 0 || !unlocked[zi]) return <Navigate to="/" replace />;
  const zone = ZONES[zi];
  if (zi === ZONES.length - 1) return <LastZone zone={zone} />;

  return (
    <div className="stack-lg">
      <Link to="/" className="back">
        ← Zone
      </Link>
      <header>
        <div className="zone-step">
          Etapa {teamZoneOrder(team).indexOf(zi) + 1} {zone.icon}
        </div>
        <h1>{zone.name}</h1>
        <p className="muted">{zone.blurb}</p>
      </header>
      <div className="stack">
        {zone.tasks.map((task, i) => (
          <Link key={task.id} to={`/proba/${task.id}`} className="card task-card">
            <div className="task-num">{i + 1}</div>
            <div className="task-body">
              <div className="row between wrap">
                <h3>
                  {task.icon} {task.title}
                </h3>
                <StatusChip status={submissions[task.id]?.status} />
              </div>
              <p className="muted small">📍 {task.location}</p>
              <p className="small">{task.headline}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
