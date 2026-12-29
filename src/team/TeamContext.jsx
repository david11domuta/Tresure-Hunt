import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import { randomCode, toMillis } from '../lib/utils.js';
import { memberView, zoneUnlockState } from '../data/zones.js';

const TeamCtx = createContext(null);
export const useTeam = () => useContext(TeamCtx);

export function TeamProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading
  const [teamId, setTeamId] = useState(undefined);
  const [team, setTeam] = useState(undefined); // undefined = loading, null = missing
  const [submissions, setSubmissions] = useState(null); // null = loading
  const [qrScans, setQrScans] = useState([]);
  const [alarmStarts, setAlarmStarts] = useState({}); // { alarm_0: ms }
  const [alarmStops, setAlarmStops] = useState({});
  const [config, setConfig] = useState({});
  const [memberIndex, setMemberIndex] = useState(undefined); // undefined = loading, null = nu a ales

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);

  // Public config (story, cipher text, hints, announcements...)
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'config', 'public'),
        (s) => setConfig(s.data() || {}),
        () => setConfig({})
      ),
    []
  );

  // users/{uid} -> teamId
  useEffect(() => {
    if (user === undefined) return;
    if (!user) {
      setTeamId(null);
      return;
    }
    // Only follow a team once the server has confirmed the membership. Locally pending writes
    // (right after registering/joining) would make the team listeners fail the security rules.
    return onSnapshot(
      doc(db, 'users', user.uid),
      { includeMetadataChanges: true },
      (s) => {
        if (s.metadata.hasPendingWrites) return;
        setTeamId(s.exists() ? s.data().teamId : null);
      },
      () => setTeamId(null)
    );
  }, [user]);

  // Team doc + sub-collections
  useEffect(() => {
    setTeam(teamId ? undefined : null);
    setSubmissions(null);
    setQrScans([]);
    setAlarmStarts({});
    setAlarmStops({});
    setMemberIndex(undefined);
    if (!teamId) return;
    const unsubs = [
      listenWithRetry(doc(db, 'teams', teamId, 'devices', user.uid), (s) => setMemberIndex(s.exists() ? s.data().index : null)),
      listenWithRetry(doc(db, 'teams', teamId), (s) => setTeam(s.exists() ? { id: s.id, ...s.data() } : null)),
      listenWithRetry(collection(db, 'teams', teamId, 'submissions'), (qs) => {
        const map = {};
        qs.forEach((d) => (map[d.id] = { id: d.id, ...d.data() }));
        setSubmissions(map);
      }),
      listenWithRetry(collection(db, 'teams', teamId, 'qr'), (qs) => setQrScans(qs.docs.map((d) => ({ id: d.id, ...d.data() })))),
      listenWithRetry(collection(db, 'teams', teamId, 'starts'), (qs) =>
        setAlarmStarts(Object.fromEntries(qs.docs.map((d) => [d.id, toMillis(d.data({ serverTimestamps: 'estimate' }).at)])))
      ),
      // only server-confirmed checks: a wrong code is visible locally until the rules reject it
      listenWithRetry(
        collection(db, 'teams', teamId, 'checks'),
        (qs) =>
          setAlarmStops(
            Object.fromEntries(qs.docs.filter((d) => !d.metadata.hasPendingWrites).map((d) => [d.id, toMillis(d.data().checkedAt)]))
          ),
        { includeMetadataChanges: true }
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [teamId, user]);

  const value = useMemo(() => {
    const loading = user === undefined || (user && teamId === undefined) || (teamId && (team === undefined || (team && (team.id !== teamId || memberIndex === undefined || submissions === null))));
    // imediat după deconectare `team` mai ține o clipă echipa veche
    const current = team && team.id === teamId ? team : null;
    return {
      user,
      teamId: current ? teamId : null,
      team: current,
      submissions: submissions || {},
      qrScans,
      alarmStarts,
      alarmStops,
      config,
      loading,
      unlocked: zoneUnlockState(team, submissions || {}, config),
      registerTeam,
      joinTeam,
      leaveTeam,
      memberIndex,
      view: memberView(team, memberIndex),
      claimMember: (index) => claimMember(teamId, index),
    };
  }, [user, teamId, team, submissions, qrScans, alarmStarts, alarmStops, config, memberIndex]);

  return <TeamCtx.Provider value={value}>{children}</TeamCtx.Provider>;
}

/** onSnapshot that re-subscribes after an error (a Firestore listener stops for good once it errors). */
function listenWithRetry(target, onNext, options = {}, delayMs = 2000) {
  let unsub = () => {};
  let timer = null;
  let stopped = false;
  const start = () => {
    unsub = onSnapshot(target, options, onNext, (err) => {
      console.warn('Listener error, retrying:', err?.code);
      if (!stopped) timer = setTimeout(start, delayMs);
    });
  };
  start();
  return () => {
    stopped = true;
    clearTimeout(timer);
    unsub();
  };
}

async function ensureUser() {
  if (auth.currentUser) return auth.currentUser;
  const cred = await signInAnonymously(auth);
  return cred.user;
}

async function registerTeam({ name, members }) {
  const u = await ensureUser();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode(6);
    const ref = doc(db, 'teams', code);
    const existing = await getDoc(ref).catch(() => null);
    if (existing?.exists()) continue;
    const batch = writeBatch(db);
    batch.set(ref, {
      name: name.trim(),
      members: members.map((m) => m.trim()).filter(Boolean),
      memberUids: [u.uid],
      unlockedZone: 0,
      symbols: [],
      createdAt: serverTimestamp(),
      createdBy: u.uid,
    });
    batch.set(doc(db, 'users', u.uid), { teamId: code, joinedAt: serverTimestamp() });
    await batch.commit();
    return code;
  }
  throw new Error('Nu am putut genera un cod de echipă. Încercați din nou.');
}

async function joinTeam(rawCode) {
  const code = rawCode.trim().toUpperCase();
  const u = await ensureUser();
  const snap = await getDoc(doc(db, 'teams', code));
  if (!snap.exists()) throw new Error('Nu există nicio echipă cu acest cod.');
  const batch = writeBatch(db);
  if (!(snap.data().memberUids || []).includes(u.uid)) {
    batch.update(snap.ref, { memberUids: arrayUnion(u.uid) });
  }
  batch.set(doc(db, 'users', u.uid), { teamId: code, joinedAt: serverTimestamp() });
  await batch.commit();
  return code;
}

/** Leagă definitiv acest telefon de un nume. Regulile refuză un nume deja luat sau un al doilea nume. */
async function claimMember(teamId, index) {
  const uid = auth.currentUser.uid;
  const batch = writeBatch(db);
  batch.set(doc(db, 'teams', teamId, 'claims', String(index)), { uid });
  batch.set(doc(db, 'teams', teamId, 'devices', uid), { index });
  await batch.commit();
}

async function leaveTeam() {
  if (!auth.currentUser) return;
  await deleteDoc(doc(db, 'users', auth.currentUser.uid));
}
