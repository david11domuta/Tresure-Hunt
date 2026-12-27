import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import L from 'leaflet';
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import { useTeam } from './TeamContext.jsx';
import { createFogMap } from '../components/fogMap.js';
import { Notice } from '../components/ui.jsx';
import { ZONES } from '../data/zones.js';

export default function MapPage() {
  const { view, unlocked } = useTeam();
  if (!view.map || !unlocked[ZONES.length - 1]) return <Navigate to="/" replace />;
  return <NavigatorMap />;
}

function NavigatorMap() {
  const { teamId, team, memberIndex } = useTeam();
  const name = team.members[memberIndex];
  const ref = useRef(null);
  const [error, setError] = useState('');
  const [located, setLocated] = useState(false);
  const mapRef = useRef(null);
  const myPos = useRef(null);
  const follow = useRef(true); // harta urmărește omul până când o trage cu degetul

  useEffect(() => {
    const view = createFogMap(ref.current);
    mapRef.current = view.map;
    view.map.on('dragstart', () => (follow.current = false));
    const me = L.circleMarker([0, 0], { radius: 7, pane: 'sus', fillOpacity: 1 });
    let lastSent = 0;
    let wakeLock;

    // ecranul rămâne aprins, ca GPS-ul să nu se oprească
    const keepAwake = () => navigator.wakeLock?.request('screen').then((l) => (wakeLock = l)).catch(() => {});
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);

    const unsub = onSnapshot(collection(db, 'teams', teamId, 'trail'), (qs) => view.setPoints(qs.docs.map((d) => d.data())));

    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setError('');
        if (coords.accuracy > 40) return; // semnal prea imprecis
        const { latitude: lat, longitude: lng } = coords;
        me.setLatLng([lat, lng]).addTo(view.map);
        myPos.current = [lat, lng];
        setLocated(true);
        if (follow.current) view.map.panTo([lat, lng]);
        const id = `${lat.toFixed(4)}_${lng.toFixed(4)}`;
        setDoc(doc(db, 'teams', teamId, 'trail', id), { lat, lng }).catch(() => {});
        if (Date.now() - lastSent > 5000) {
          lastSent = Date.now();
          setDoc(doc(db, 'teams', teamId, 'positions', auth.currentUser.uid), { lat, lng, name, updatedAt: serverTimestamp() }).catch(() => {});
        }
      },
      () => setError('Activează locația pentru această pagină.'),
      { enableHighAccuracy: true }
    );

    return () => {
      navigator.geolocation.clearWatch(watch);
      document.removeEventListener('visibilitychange', keepAwake);
      wakeLock?.release();
      unsub();
      view.remove();
    };
  }, [teamId, name]);

  function recenter() {
    follow.current = true;
    mapRef.current.setView(myPos.current, 17);
  }

  return (
    <div className="stack">
      <Link to={`/zona/${ZONES[ZONES.length - 1].id}`} className="back">← Înapoi</Link>
      {error && <Notice tone="bad">{error}</Notice>}
      <div ref={ref} style={{ height: '70vh', zIndex: 0 }} />
      <button type="button" className="btn btn-primary" disabled={!located} onClick={recenter}>
        📍 Recentrează
      </button>
    </div>
  );
}
