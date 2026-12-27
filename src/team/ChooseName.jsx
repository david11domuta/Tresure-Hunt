import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { useTeam } from './TeamContext.jsx';
import { Notice } from '../components/ui.jsx';
import { errorMessage } from '../lib/utils.js';

/** Fiecare telefon își alege o singură dată numele. Numele luate nu mai pot fi alese. */
export default function ChooseName() {
  const { team, teamId, claimMember, leaveTeam } = useTeam();
  const [taken, setTaken] = useState([]);
  const [error, setError] = useState('');

  useEffect(
    () => onSnapshot(collection(db, 'teams', teamId, 'claims'), (qs) => setTaken(qs.docs.map((d) => Number(d.id)))),
    [teamId]
  );

  function choose(name, index) {
    if (!confirm(`Ești ${name}? Telefonul rămâne pe acest nume; doar organizatorii îl pot schimba.`)) return;
    setError('');
    claimMember(index).catch((err) => setError(errorMessage(err)));
  }

  return (
    <div className="page stack">
      <h2>Cine ești?</h2>
      <p className="muted">
        Echipa {team.name} · cod <b>{teamId}</b>
      </p>
      {error && <Notice tone="bad">{error}</Notice>}
      {team.members.map((name, i) => (
        <button key={i} className="btn btn-secondary" disabled={taken.includes(i)} onClick={() => choose(name, i)}>
          {name} {taken.includes(i) && '· ales pe alt telefon'}
        </button>
      ))}
      <button className="btn btn-ghost btn-sm" onClick={() => leaveTeam()}>
        Nu e echipa mea
      </button>
    </div>
  );
}
