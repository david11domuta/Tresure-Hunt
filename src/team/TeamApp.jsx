import { useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { useTeam } from './TeamContext.jsx';
import { Logo, Spinner } from '../components/ui.jsx';
import Landing from './Landing.jsx';
import Dashboard from './Dashboard.jsx';
import ZonePage from './ZonePage.jsx';
import TaskPage from './TaskPage.jsx';
import QrLanding from './QrLanding.jsx';
import MapPage from './MapPage.jsx';
import ChooseName from './ChooseName.jsx';

export default function TeamApp() {
  const { loading, team, config, memberIndex } = useTeam();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page center">
        <Logo />
        <Spinner label="Se încarcă..." />
      </div>
    );
  }

  if (!team) {
    const qrMatch = location.pathname.startsWith('/qr/');
    return (
      <div className="page">
        {qrMatch && (
          <div className="notice notice-warn" style={{ marginBottom: 16 }}>
            Ați scanat un cod QR, dar acest telefon nu este conectat la o echipă. Intrați în echipă cu codul ei,
            iar codul QR va fi înregistrat automat.
          </div>
        )}
        <Landing />
      </div>
    );
  }

  if (team.members[memberIndex] == null) return <ChooseName />;

  // până nu deschide organizatorul jocul, echipele văd doar pagina de așteptare
  if (config.gameOpen !== true) {
    return (
      <div className="page center stack center-text">
        <Logo />
        <div className="big-emoji">⏳</div>
        <h1>Așteptați startul</h1>
        <p>
          Echipa <b>{team.name}</b> este pregătită. Jocul pornește când dau drumul organizatorii.
        </p>
        <p className="muted small">Codul echipei, pentru colegi:</p>
        <p className="team-code">{team.id}</p>
        {config.announcement && <div className="announcement">📣 {config.announcement}</div>}
      </div>
    );
  }

  return (
    <div className="shell">
      <TeamHeader />
      {config.announcement && <div className="announcement">📣 {config.announcement}</div>}
      <main className="page">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/zona/:zoneId" element={<ZonePage />} />
          <Route path="/proba/:taskId" element={<TaskPage />} />
          <Route path="/qr/:code" element={<QrLanding />} />
          <Route path="/harta" element={<MapPage />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </main>
    </div>
  );
}

function TeamHeader() {
  const { team, teamId, memberIndex, leaveTeam } = useTeam();
  const [open, setOpen] = useState(false);
  return (
    <header className="topbar">
      <Link to="/" className="topbar-brand">
        <Logo small />
      </Link>
      <button className="team-pill" onClick={() => setOpen((o) => !o)}>
        {team.members[memberIndex]} <span className="muted">· {team.name}</span>
      </button>
      {open && (
        <div className="menu" onMouseLeave={() => setOpen(false)}>
          <p>
            <b>{team.name}</b>
          </p>
          <p className="muted small">Codul echipei (pentru alți membri):</p>
          <p className="team-code">{teamId}</p>
          <p className="muted small">{(team.members || []).join(', ')}</p>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              if (confirm('Deconectați acest telefon de la echipă? Vă puteți reconecta oricând cu codul echipei.')) leaveTeam();
            }}
          >
            Deconectează telefonul
          </button>
        </div>
      )}
    </header>
  );
}
