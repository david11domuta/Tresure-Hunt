import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { collectionGroup, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { useAdminData } from './AdminData.jsx';
import { createFogMap } from '../components/fogMap.js';
import { Notice } from '../components/ui.jsx';
import { TARGETS, TARGET_RADIUS_M, visibleTargets } from '../data/map.js';
import { errorMessage, formatTime, toMillis } from '../lib/utils.js';

const withTeam = (qs) => qs.docs.map((d) => ({ teamId: d.ref.parent.parent.id, id: d.id, ...d.data() }));

export default function MapAdmin() {
  const { teams, qrScans } = useAdminData();
  const ref = useRef(null);
  const view = useRef(null);
  const layer = useRef(null);
  const [positions, setPositions] = useState([]);
  const [trail, setTrail] = useState([]);
  const [teamId, setTeamId] = useState('');
  const [fog, setFog] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // un rând pentru fiecare echipă: cine e navigatorul și unde a fost văzut ultima dată
  const navigators = teams
    .filter((t) => !teamId || t.id === teamId)
    .flatMap((t) => {
      const list = (t.members || []).map((name, i) => ({ name, i })).filter(({ i }) => t.roles?.[i] === 'navigator');
      if (!list.length) return [{ key: t.id, team: t.name }];
      return list.map(({ name, i }) => {
        const pos = positions
          .filter((p) => p.teamId === t.id && p.name === name)
          .sort((a, b) => (toMillis(b.updatedAt) || 0) - (toMillis(a.updatedAt) || 0))[0];
        return { key: `${t.id}-${i}`, team: t.name, name, pos };
      });
    });

  const seen = (pos) => {
    const min = Math.floor((now - (toMillis(pos.updatedAt) || now)) / 60000);
    return min < 2 ? 'acum' : `⚠️ acum ${min} min`;
  };

  useEffect(() => {
    view.current = createFogMap(ref.current);
    const { map } = view.current;
    TARGETS.forEach((t, i) => {
      L.circle([t.lat, t.lng], { radius: TARGET_RADIUS_M, color: '#ff3b5c', pane: 'sus' }).bindTooltip(`Ținta ${i + 1}`, { permanent: true }).addTo(map);
    });
    // click pe hartă = coordonatele, gata de copiat în map.js
    map.on('click', (e) => L.popup().setLatLng(e.latlng).setContent(`{ lat: ${e.latlng.lat}, lng: ${e.latlng.lng} },`).openOn(map));
    layer.current = L.layerGroup().addTo(map);
    const onError = (err) => setError(errorMessage(err));
    const unsubs = [
      onSnapshot(collectionGroup(db, 'positions'), (qs) => setPositions(withTeam(qs)), onError),
      onSnapshot(collectionGroup(db, 'trail'), (qs) => setTrail(withTeam(qs)), onError),
    ];
    return () => {
      unsubs.forEach((u) => u());
      view.current.remove();
    };
  }, []);

  useEffect(() => {
    view.current.setFog(fog);
    const team = teams.find((t) => t.id === teamId);
    view.current.setTargets(team ? visibleTargets(team, qrScans.filter((q) => q.teamId === teamId)) : TARGETS);
    view.current.setPoints(trail.filter((p) => p.teamId === teamId));
  }, [fog, trail, teamId, teams, qrScans]);

  useEffect(() => {
    layer.current.clearLayers();
    trail
      .filter((p) => p.teamId === teamId)
      .forEach((p) => L.circleMarker([p.lat, p.lng], { radius: 2, pane: 'sus' }).addTo(layer.current));
    positions
      .filter((p) => !teamId || p.teamId === teamId)
      .forEach((p) => {
        const label = document.createElement('span');
        label.textContent = `${teams.find((t) => t.id === p.teamId)?.name || p.teamId} · ${p.name} · ${formatTime(p.updatedAt)}`;
        L.circleMarker([p.lat, p.lng], { radius: 8, color: '#ffb020', fillOpacity: 0.9, pane: 'sus' })
          .bindTooltip(label, { permanent: true })
          .addTo(layer.current);
      });
  }, [positions, trail, teamId, teams]);

  return (
    <div className="stack">
      <h1>Hartă</h1>
      <div className="row gap wrap">
        <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          <option value="">Toate echipele</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={fog} onChange={(e) => setFog(e.target.checked)} /> Arată ceața ca la jucători
        </label>
      </div>
      <div className="row gap wrap">
        {TARGETS.map((t, i) => (
          <button key={i} type="button" className="btn btn-secondary btn-sm" onClick={() => view.current.map.setView([t.lat, t.lng], 18)}>
            📍 Ținta {i + 1}
          </button>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => view.current.map.fitBounds(TARGETS.map((t) => [t.lat, t.lng]))}>
          Toate
        </button>
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      <div ref={ref} style={{ height: '70vh', zIndex: 0 }} />
      <section className="card stack">
        <h2 className="card-title">Navigatori</h2>
        {navigators.map((n) => (
          <div key={n.key} className="row between wrap">
            <span>
              <b>{n.team}</b> · {n.name || 'fără navigator'}
            </span>
            {n.pos ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => view.current.map.setView([n.pos.lat, n.pos.lng], 18)}>
                {seen(n.pos)} · Arată
              </button>
            ) : (
              n.name && <span className="muted small">nu a deschis încă harta</span>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
