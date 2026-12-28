import { useState } from 'react';
import { useTeam } from './TeamContext.jsx';
import { Logo, Notice } from '../components/ui.jsx';
import { errorMessage } from '../lib/utils.js';
import { ALL_TASKS } from '../data/zones.js';

const MIN = 4;
const MAX = 10;

export default function Landing() {
  const { config } = useTeam();
  const [mode, setMode] = useState(null); // 'register' | 'join'
  const registrationOpen = config.registrationOpen !== false;

  return (
    <div className="landing">
      <div className="hero">
        <Logo />
        <p className="hero-sub">3 zone · {ALL_TASKS.length} probe</p>
        <p className="hero-text">Tăcerea lui Dumnezeu: ce fac când nu mă simt chemat?</p>
      </div>

      {!mode && (
        <div className="stack">
          {registrationOpen && (
            <button className="btn btn-primary btn-lg" onClick={() => setMode('register')}>
              Înregistrează echipa
            </button>
          )}
          <button className="btn btn-secondary btn-lg" onClick={() => setMode('join')}>
            Am deja un cod de echipă
          </button>
          {!registrationOpen && <Notice>Înregistrarea echipelor noi este închisă.</Notice>}
        </div>
      )}

      {mode === 'register' && <RegisterForm onBack={() => setMode(null)} />}
      {mode === 'join' && <JoinForm onBack={() => setMode(null)} />}
    </div>
  );
}

function RegisterForm({ onBack }) {
  const { registerTeam } = useTeam();
  const [name, setName] = useState('');
  const [members, setMembers] = useState(Array(MIN).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const filled = members.map((m) => m.trim()).filter(Boolean);
  const valid = name.trim().length >= 2 && filled.length >= MIN && filled.length <= MAX;

  function onEnter(e) {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const form = e.currentTarget;
    const inputs = () => [...form.querySelectorAll('input')];
    const i = inputs().indexOf(e.target);
    if (inputs()[i + 1]) inputs()[i + 1].focus();
    else if (e.target.value.trim() && members.length < MAX) {
      setMembers([...members, '']);
      setTimeout(() => inputs()[i + 1]?.focus(), 0);
    } else form.querySelector('.btn-primary')?.focus();
  }

  async function submit(e) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError('');
    try {
      await registerTeam({ name, members: filled });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="card stack" onSubmit={submit} onKeyDown={onEnter}>
      <h2>Echipă nouă</h2>
      <label className="field">
        <span>Numele echipei</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="ex: Cei Treji" required />
      </label>
      <div className="field">
        <span>
          Membrii echipei ({MIN}–{MAX} persoane)
        </span>
        {members.map((m, i) => (
          <div className="row" key={i}>
            <input
              value={m}
              maxLength={40}
              onChange={(e) => setMembers(members.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={`Membrul ${i + 1}`}
            />
            {members.length > MIN && (
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setMembers(members.filter((_, j) => j !== i))} aria-label="Șterge">
                ✕
              </button>
            )}
          </div>
        ))}
        {members.length < MAX && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMembers([...members, ''])}>
            + Adaugă membru
          </button>
        )}
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      <button className="btn btn-primary btn-lg" disabled={!valid || busy}>
        {busy ? 'Se creează...' : 'Creează echipa'}
      </button>
      <button type="button" className="btn btn-ghost" onClick={onBack}>
        Înapoi
      </button>
      <p className="muted small">După creare primiți un cod. Ceilalți membri îl folosesc ca să intre în echipă de pe telefoanele lor.</p>
    </form>
  );
}

function JoinForm({ onBack }) {
  const { joinTeam } = useTeam();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await joinTeam(code);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>Intră în echipă</h2>
      <label className="field">
        <span>Codul echipei</span>
        <input
          className="code-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          maxLength={10}
          placeholder="ABC123"
          autoCapitalize="characters"
          autoComplete="off"
          required
        />
      </label>
      {error && <Notice tone="bad">{error}</Notice>}
      <button className="btn btn-primary btn-lg" disabled={code.length < 4 || busy}>
        {busy ? 'Se conectează...' : 'Intră'}
      </button>
      <button type="button" className="btn btn-ghost" onClick={onBack}>
        Înapoi
      </button>
    </form>
  );
}
