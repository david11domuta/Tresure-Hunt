import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { collection, collectionGroup, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { ALL_TASKS, QR_COUNT, TARGET_POINTS, TASKS_BY_ID, isDone } from '../data/zones.js';

const Ctx = createContext(null);
export const useAdminData = () => useContext(Ctx);

export function AdminDataProvider({ children }) {
  const [teams, setTeams] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [qrScans, setQrScans] = useState([]);
  const [claims, setClaims] = useState({}); // { teamId: { memberIndex: uid } }
  const [config, setConfig] = useState({});
  const [secret, setSecret] = useState({});
  const [loaded, setLoaded] = useState({ config: false, secret: false });

  // Settings forms wait for server-confirmed data. includeMetadataChanges is required: when the cached copy
  // equals the server copy, Firestore otherwise never sends a "fromCache: false" snapshot.
  useEffect(() => {
    const unsubs = [
      onSnapshot(collection(db, 'teams'), (qs) => setTeams(qs.docs.map((d) => ({ id: d.id, ...d.data() })))),
      onSnapshot(collectionGroup(db, 'submissions'), (qs) =>
        setSubmissions(qs.docs.map((d) => ({ id: d.id, teamId: d.ref.parent.parent.id, ...d.data() })))
      ),
      onSnapshot(collectionGroup(db, 'qr'), (qs) =>
        setQrScans(qs.docs.map((d) => ({ id: d.id, teamId: d.ref.parent.parent.id, ...d.data() })))
      ),
      onSnapshot(collectionGroup(db, 'claims'), (qs) => {
        const map = {};
        qs.forEach((d) => ((map[d.ref.parent.parent.id] ||= {})[d.id] = d.data().uid));
        setClaims(map);
      }),
      onSnapshot(doc(db, 'config', 'public'), { includeMetadataChanges: true }, (s) => {
        setConfig(s.data() || {});
        if (!s.metadata.fromCache) setLoaded((l) => ({ ...l, config: true }));
      }, () => setLoaded((l) => ({ ...l, config: true }))),
      onSnapshot(doc(db, 'secret', 'answers'), { includeMetadataChanges: true }, (s) => {
        setSecret(s.data() || {});
        if (!s.metadata.fromCache) setLoaded((l) => ({ ...l, secret: true }));
      }, () => setLoaded((l) => ({ ...l, secret: true }))),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const value = useMemo(() => {
    const byTeam = {};
    // Submissions of removed tasks (e.g. the old "Video reclamă") stay in Firestore but are ignored.
    const activeSubmissions = submissions.filter((s) => TASKS_BY_ID[s.taskId || s.id]);
    activeSubmissions.forEach((s) => {
      (byTeam[s.teamId] ||= {})[s.taskId || s.id] = s;
    });
    const stats = Object.fromEntries(
      teams.map((t) => {
        const subs = byTeam[t.id] || {};
        const done = ALL_TASKS.filter((task) => isDone(subs[task.id])).length;
        const approved = Object.values(subs).filter((s) => s.status === 'approved').length;
        const qr = new Set(qrScans.filter((q) => q.teamId === t.id && q.index <= QR_COUNT).map((q) => q.index)).size;
        const points = qr * TARGET_POINTS + Object.values(subs).reduce((sum, s) => sum + (s.status === 'approved' ? Number(s.points) || 0 : 0), 0);
        const pending = Object.values(subs).filter((s) => s.status === 'submitted').length;
        return [t.id, { done, approved, points, pending, qr, subs }];
      })
    );
    const settingsReady = loaded.config && loaded.secret;
    return { teams, submissions: activeSubmissions, qrScans, claims, config, secret, byTeam, stats, settingsReady };
  }, [teams, submissions, qrScans, claims, config, secret, loaded]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
