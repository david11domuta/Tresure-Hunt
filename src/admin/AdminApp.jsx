import { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import { Logo, Notice, Spinner } from '../components/ui.jsx';
import { AdminDataProvider, useAdminData } from './AdminData.jsx';
import Overview from './Overview.jsx';
import TeamDetail from './TeamDetail.jsx';
import ReviewQueue from './ReviewQueue.jsx';
import Leaderboard from './Leaderboard.jsx';
import Settings from './Settings.jsx';
import QrPrint from './QrPrint.jsx';
import MapAdmin from './MapAdmin.jsx';
import Times from './Times.jsx';
import { errorMessage } from '../lib/utils.js';

export default function AdminApp() {
  const [user, setUser] = useState(undefined);
  const [isAdmin, setIsAdmin] = useState(undefined);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setUser(u);
        setIsAdmin(undefined);
        if (!u || u.isAnonymous) return setIsAdmin(false);
        try {
          const snap = await getDoc(doc(db, 'admins', u.uid));
          setIsAdmin(snap.exists());
        } catch {
          setIsAdmin(false);
        }
      }),
    []
  );

  if (user === undefined || (user && isAdmin === undefined)) {
    return (
      <div className="page center">
        <Spinner label="Se încarcă..." />
      </div>
    );
  }

  if (!user || user.isAnonymous) return <AdminLogin anonymous={user?.isAnonymous} />;

  if (!isAdmin) {
    return (
      <div className="page center stack">
        <Logo />
        <Notice tone="warn">
          Contul <b>{user.email}</b> nu are drepturi de organizator.
          <br />
          În Firebase Console → Firestore, creați colecția <code>admins</code> cu un document al cărui ID este:
          <br />
          <code className="select">{user.uid}</code>
        </Notice>
        <button className="btn btn-ghost" onClick={() => signOut(auth)}>
          Deconectare
        </button>
      </div>
    );
  }

  return (
    <AdminDataProvider>
      <div className="admin-shell">
        <header className="admin-top">
          <Logo small />
          <nav className="admin-nav">
            <NavLink end to="/admin">
              Echipe
            </NavLink>
            <ReviewNavLink />
            <NavLink to="/admin/clasament">Clasament</NavLink>
            <NavLink to="/admin/timpi">Timpi</NavLink>
            <NavLink to="/admin/harta">Hartă</NavLink>
            <NavLink to="/admin/setari">Setări</NavLink>
          </nav>
          <button className="btn btn-ghost btn-sm" onClick={() => signOut(auth)}>
            Ieșire
          </button>
        </header>
        <main className="admin-page">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="echipa/:teamId" element={<TeamDetail />} />
            <Route path="verificare" element={<ReviewQueue />} />
            <Route path="clasament" element={<Leaderboard />} />
            <Route path="setari" element={<Settings />} />
            <Route path="qr" element={<QrPrint />} />
            <Route path="timpi" element={<Times />} />
            <Route path="harta" element={<MapAdmin />} />
          </Routes>
        </main>
      </div>
    </AdminDataProvider>
  );
}

function ReviewNavLink() {
  const { submissions } = useAdminData();
  const pending = submissions.filter((s) => s.status === 'submitted').length;
  return (
    <NavLink to="/admin/verificare">
      De verificat {pending > 0 && <span className="badge">{pending}</span>}
    </NavLink>
  );
}

function AdminLogin({ anonymous }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setError(err?.code?.includes('invalid') ? 'Email sau parolă greșită.' : errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="page center">
      <form className="card stack login" onSubmit={submit}>
        <Logo />
        <h2>Panou organizatori</h2>
        {anonymous && (
          <Notice tone="warn">Acest browser este conectat la o echipă. Autentificarea ca organizator va deconecta echipa de pe acest dispozitiv.</Notice>
        )}
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span>Parolă</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <Notice tone="bad">{error}</Notice>}
        <button className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? 'Se conectează...' : 'Intră'}
        </button>
      </form>
    </div>
  );
}
