import { useState } from 'react';
import { useAdminData } from './AdminData.jsx';
import SubmissionReview from './SubmissionReview.jsx';
import { ZONES } from '../data/zones.js';
import { toMillis } from '../lib/utils.js';

export default function ReviewQueue() {
  const { submissions, teams } = useAdminData();
  const [zone, setZone] = useState('all');
  const [status, setStatus] = useState('submitted');
  const teamById = Object.fromEntries(teams.map((t) => [t.id, t]));

  const list = submissions
    .filter((s) => teamById[s.teamId])
    .filter((s) => (status === 'all' ? true : s.status === status))
    .filter((s) => (zone === 'all' ? true : s.zoneId === zone))
    .sort((a, b) => (toMillis(a.submittedAt || a.updatedAt) || 0) - (toMillis(b.submittedAt || b.updatedAt) || 0));

  return (
    <div className="stack-lg">
      <div className="row between wrap">
        <h1>De verificat</h1>
        <div className="row gap">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="submitted">Trimise (neverificate)</option>
            <option value="in_progress">În lucru</option>
            <option value="approved">Validate</option>
            <option value="rejected">Respinse</option>
            <option value="all">Toate</option>
          </select>
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            <option value="all">Toate zonele</option>
            {ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.short}
              </option>
            ))}
          </select>
        </div>
      </div>
      {list.length === 0 && <p className="muted">Nimic de afișat. 🎉</p>}
      {list.map((s) => (
        <SubmissionReview key={`${s.teamId}-${s.id}`} team={teamById[s.teamId]} taskId={s.id} sub={s} showTeam />
      ))}
    </div>
  );
}
