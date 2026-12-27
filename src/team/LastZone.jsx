import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { useTeam } from './TeamContext.jsx';
import { ROLES } from '../data/zones.js';
import { TARGETS, TARGET_RADIUS_M } from '../data/map.js';
import { Notice, StatusChip } from '../components/ui.jsx';

export default function LastZone({ zone }) {
  const { team, role, memberIndex, chooseMember, submissions } = useTeam();
  const view = ROLES[role];

  if (team.members[memberIndex] == null) {
    return (
      <div className="stack">
        <Link to="/" className="back">← Zone</Link>
        <h2>Cine ești?</h2>
        {team.members.map((name, i) => (
          <button key={i} className="btn btn-secondary" onClick={() => chooseMember(i)}>
            {name}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <Link to="/" className="back">← Zone</Link>
      <header>
        <h1>{view ? view.label : zone.name}</h1>
        <p className="muted">{team.members[memberIndex]}</p>
        <button className="btn btn-ghost btn-sm" onClick={() => chooseMember(null)}>
          Nu ești tu?
        </button>
      </header>
      {!view && <Notice>Așteaptă să primești un rol de la organizatori.</Notice>}
      {view?.map && (
        <Link to="/harta" className="btn btn-primary btn-lg">
          🗺️ Deschide harta
        </Link>
      )}
      {view?.clues && <Clues />}
      {zone.tasks
        .filter((t) => view?.tasks.includes(t.id))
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

/** Indiciul următor apare după ce echipa ajunge la ținta curentă. */
function Clues() {
  const { teamId, config } = useTeam();
  const [points, setPoints] = useState([]);

  useEffect(() => onSnapshot(collection(db, 'teams', teamId, 'trail'), (qs) => setPoints(qs.docs.map((d) => d.data()))), [teamId]);

  const reached = (t) => points.some((p) => L.latLng(p.lat, p.lng).distanceTo([t.lat, t.lng]) <= TARGET_RADIUS_M);
  const next = TARGETS.findIndex((t) => !reached(t));
  const shown = next === -1 ? TARGETS.length : next + 1;

  return (
    <div className="stack">
      {TARGETS.slice(0, shown).map((_, i) => (
        <div key={i} className={`card ${next === -1 || i < next ? 'hint-found' : ''}`}>
          <b>
            Indiciul {i + 1} {(next === -1 || i < next) && '✓'}
          </b>
          <p>{config.clues?.[i] || <span className="muted">Indiciul nu a fost adăugat încă.</span>}</p>
        </div>
      ))}
      {next === -1 && <Notice tone="ok">Ați ajuns în toate locurile! 🎉</Notice>}
    </div>
  );
}
