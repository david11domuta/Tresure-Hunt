import { Link, Navigate, useParams } from 'react-router-dom';
import { useTeam } from './TeamContext.jsx';
import { ROLES, TASKS_BY_ID, ZONES, teamZoneOrder } from '../data/zones.js';
import { Notice, StatusChip } from '../components/ui.jsx';
import UploadTask from './tasks/UploadTask.jsx';
import MemoryTask from './tasks/MemoryTask.jsx';
import CipherTask from './tasks/CipherTask.jsx';
import AlarmTask from './tasks/AlarmTask.jsx';
import QrTask from './tasks/QrTask.jsx';

const COMPONENTS = {
  upload: UploadTask,
  memory: MemoryTask,
  cipher: CipherTask,
  alarm: AlarmTask,
  qr: QrTask,
};

export default function TaskPage() {
  const { taskId } = useParams();
  const { team, submissions, unlocked, role } = useTeam();
  const task = TASKS_BY_ID[taskId];
  if (!task || !unlocked[task.zoneIndex]) return <Navigate to="/" replace />;
  const zone = ZONES[task.zoneIndex];
  if (task.zoneIndex === ZONES.length - 1 && !ROLES[role]?.tasks.includes(task.id)) {
    return <Navigate to={`/zona/${zone.id}`} replace />;
  }
  const sub = submissions[task.id];
  const Body = COMPONENTS[task.type];
  const locked = sub?.status === 'approved';

  return (
    <div className="stack-lg">
      <Link to={`/zona/${zone.id}`} className="back">
        ← {zone.name}
      </Link>
      <header className="task-header">
        <div className="row between wrap">
          <div className="zone-step">
            Etapa {teamZoneOrder(team).indexOf(task.zoneIndex) + 1} · 📍 {task.location}
          </div>
          <StatusChip status={sub?.status} />
        </div>
        <h1>
          {task.icon} {task.title}
        </h1>
      </header>

      {sub?.status === 'rejected' && (
        <Notice tone="bad">
          <b>Proba trebuie refăcută.</b> {sub.feedback || ''}
        </Notice>
      )}
      {sub?.status === 'approved' && (
        <Notice tone="ok">
          <b>Probă validată! {sub.points != null ? `+${sub.points} puncte` : ''}</b> {sub.feedback || ''}
        </Notice>
      )}

      <section className="card brief">
        <p className="brief-headline">{task.headline}</p>
        <p>{task.intro}</p>
        <h2 className="card-title">📋 Regulile jocului:</h2>
        <ul className="instructions">
          {task.rules.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
        <p className="output">
          <span>Rezultat cerut:</span> {task.output}
        </p>
      </section>

      <Body task={task} sub={sub} locked={locked} />
    </div>
  );
}
