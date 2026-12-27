import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAdminData } from './AdminData.jsx';
import SubmissionReview from './SubmissionReview.jsx';
import { deleteTeam, releaseMember, updateTeam } from './actions.js';
import ZoneOrderSelect from './ZoneOrderSelect.jsx';
import TargetOrderSelect from './TargetOrderSelect.jsx';
import { CIPHER_WORDS_PER_TEAM, ROLES, SYMBOLS_PER_TEAM, ZONES, hasRole, teamSymbols, zoneUnlockState } from '../data/zones.js';
import { Notice } from '../components/ui.jsx';
import { errorMessage } from '../lib/utils.js';

export default function TeamDetail() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { teams, byTeam, stats, secret, config } = useAdminData();
  const team = teams.find((t) => t.id === teamId);
  const [error, setError] = useState('');
  const [claims, setClaims] = useState({});
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', teamId, 'claims'),
        (qs) => setClaims(Object.fromEntries(qs.docs.map((d) => [d.id, d.data().uid]))),
        (err) => setError(errorMessage(err))
      ),
    [teamId]
  );
  if (!team) return <p className="muted">Se încarcă / echipa nu există.</p>;
  const subs = byTeam[team.id] || {};
  const s = stats[team.id];
  const unlocked = zoneUnlockState(team, subs, config);
  const symbolPool = secret.symbols || [];
  const cipherPool = secret.cipherWords || [];

  const run = (fn) => fn().catch((err) => setError(errorMessage(err)));

  return (
    <div className="stack-lg">
      <Link to="/admin" className="back">
        ← Echipe
      </Link>
      <div className="row between wrap">
        <div>
          <h1>{team.name}</h1>
          <p className="muted">
            Cod <b className="mono">{team.id}</b> · {(team.members || []).join(', ')} · {(team.memberUids || []).length} dispozitive
          </p>
        </div>
        <div className="score-box">
          <div className="score">{s.points}</div>
          <div className="muted small">puncte · {s.approved} validate</div>
        </div>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}

      <section className="card stack">
        <h2 className="card-title">Control</h2>
        <p className="muted small">
          Zone: {ZONES.map((z, i) => `${z.short} ${unlocked[i] ? '🔓' : '🔒'}`).join(' · ')} (etapele se deschid pentru toate echipele din pagina Echipe)
        </p>

        <label className="field inline">
          <span>Traseul echipei</span>
          <ZoneOrderSelect team={team} />
        </label>
        <label className="field inline">
          <span>Ordinea țintelor</span>
          <TargetOrderSelect team={team} />
        </label>

        <div className="row gap wrap">
          {ZONES.map((_, step) =>
            step === 0 ? null : (
              <button
                key={step}
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={(Number(team.openStage) || 0) >= step}
                onClick={() =>
                  confirm(`Deschideți etapa ${step + 1} doar pentru ${team.name}?`) && run(() => updateTeam(team.id, { openStage: step }))
                }
              >
                Deschide etapa {step + 1} doar aici
              </button>
            )
          )}
          {Number(team.openStage) > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(() => updateTeam(team.id, { openStage: 0 }))}>
              Anulează deschiderea
            </button>
          )}
        </div>

        <AssignmentSelects
          label={`Simboluri pentru „Memorie fotografică” (${SYMBOLS_PER_TEAM})`}
          count={SYMBOLS_PER_TEAM}
          options={symbolPool.map((p) => ({ value: p.key, label: p.video ? `Video ${p.video} · ${p.name}` : p.name }))}
          values={teamSymbols(team).map((x) => x.key)}
          emptyHint="Adăugați întâi lista de simboluri în Setări."
          onChange={(keys) =>
            run(() =>
              updateTeam(team.id, {
                symbols: keys
                  .map((k) => symbolPool.find((p) => p.key === k))
                  .filter(Boolean)
                  .map((p) => ({ key: p.key, name: p.name, video: p.video || null })),
              })
            )
          }
        />

        <AssignmentSelects
          label={`Coduri pentru „Cod numeric” (${CIPHER_WORDS_PER_TEAM})`}
          count={CIPHER_WORDS_PER_TEAM}
          options={cipherPool.map((w) => ({ value: w.key, label: `${w.name} · ${w.code}` }))}
          values={(team.cipherCodes || []).map((c) => c.key)}
          emptyHint="Adăugați întâi lista de cuvinte în Setări."
          onChange={(keys) =>
            run(() =>
              updateTeam(team.id, {
                cipherCodes: keys
                  .map((k) => cipherPool.find((w) => w.key === k))
                  .filter(Boolean)
                  .map((w) => ({ key: w.key, code: w.code })),
              })
            )
          }
        />

        <div className="field">
          <span>Roluri în sat</span>
          {(team.members || []).map((name, i) => (
            <label key={i} className="field inline">
              <span>{name}</span>
              {['roles', 'roles2'].map((field, n) => (
                <select
                  key={field}
                  aria-label={`Rolul ${n + 1} pentru ${name}`}
                  style={{ width: 'auto' }}
                  value={team[field]?.[i] || ''}
                  onChange={(e) => run(() => updateTeam(team.id, { [`${field}.${i}`]: e.target.value }))}
                >
                  <option value="">{n === 0 ? '–' : '+ al doilea rol'}</option>
                  {Object.entries(ROLES).map(([id, r]) => (
                    <option key={id} value={id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              ))}
              {claims[i] ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    confirm(`Eliberați numele ${name}? Telefonul lui va trebui să aleagă din nou.`) &&
                    run(() => releaseMember(team.id, i, claims[i]))
                  }
                >
                  📱 conectat · Eliberează
                </button>
              ) : (
                <span className="muted small">fără telefon</span>
              )}
            </label>
          ))}
          {Object.entries(ROLES)
            .filter(([id]) => !(team.members || []).some((_, i) => hasRole(team, i, id)))
            .map(([id, r]) => (
              <p key={id} className="small text-bad">
                Rol neatribuit: {r.label}
              </p>
            ))}
        </div>

        <button
          className="btn btn-ghost btn-sm danger"
          onClick={() => {
            if (confirm(`Ștergeți definitiv echipa ${team.name} și toate probele ei? (fișierele din Storage rămân)`)) {
              run(async () => {
                await deleteTeam(team.id);
                navigate('/admin');
              });
            }
          }}
        >
          Șterge echipa
        </button>
      </section>

      {ZONES.map((zone, zi) => (
        <section key={zone.id} className="stack">
          <h2 className="section-title">
            Zona {zi + 1}: {zone.name} {unlocked[zi] ? '' : '🔒'}
          </h2>
          {zone.tasks.map((task) => (
            <SubmissionReview key={task.id} team={team} taskId={task.id} sub={subs[task.id]} />
          ))}
        </section>
      ))}
    </div>
  );
}

/** N dropdowns to pick a team's items from a pool. */
function AssignmentSelects({ label, count, options, values, onChange, emptyHint }) {
  const padded = [...values];
  while (padded.length < count) padded.push('');
  return (
    <div className="field">
      <span>{label}</span>
      <div className="symbol-grid">
        {padded.slice(0, count).map((v, i) => (
          <select
            key={i}
            aria-label={`${label} ${i + 1}`}
            value={v}
            onChange={(e) => onChange(padded.map((x, j) => (j === i ? e.target.value : x)).filter(Boolean))}
          >
            <option value="">–</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ))}
      </div>
      {options.length === 0 && <p className="muted small">{emptyHint}</p>}
    </div>
  );
}
