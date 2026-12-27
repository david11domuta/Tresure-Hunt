import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { collectionGroup, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { useAdminData } from './AdminData.jsx';
import { createFogMap } from '../components/fogMap.js';
import { Notice } from '../components/ui.jsx';
import { TARGETS, TARGET_RADIUS_M } from '../data/map.js';
import { errorMessage, formatTime } from '../lib/utils.js';

const withTeam = (qs) => qs.docs.map((d) => ({ teamId: d.ref.parent.parent.id, id: d.id, ...d.data() }));

export default function MapAdmin() {
  const { teams } = useAdminData();
  const ref = useRef(null);
  const view = useRef(null);
  const layer = useRef(null);
  const [positions, setPositions] = useState([]);
  const [trail, setTrail] = useState([]);
  const [teamId, setTeamId] = useState('');
  const [fog, setFog] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    view.current = createFogMap(ref.current);
    const { map } = view.current;
    TARGETS.forEach((t, i) => {
      L.circle([t.lat, t.lng], { radius: TARGET_RADIUS_M, color: '#ff3b5c' }).bindTooltip(`Ținta ${i + 1}`, { permanent: true }).addTo(map);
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
    view.current.setPoints(trail.filter((p) => p.teamId === teamId));
  }, [fog, trail, teamId]);

  useEffect(() => {
    layer.current.clearLayers();
    trail
      .filter((p) => p.teamId === teamId)
      .forEach((p) => L.circleMarker([p.lat, p.lng], { radius: 2 }).addTo(layer.current));
    positions
      .filter((p) => !teamId || p.teamId === teamId)
      .forEach((p) => {
        const label = document.createElement('span');
        label.textContent = `${teams.find((t) => t.id === p.teamId)?.name || p.teamId} · ${p.name} · ${formatTime(p.updatedAt)}`;
        L.circleMarker([p.lat, p.lng], { radius: 8, color: '#ffb020', fillOpacity: 0.9 })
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
      {error && <Notice tone="bad">{error}</Notice>}
      <div ref={ref} style={{ height: '70vh', zIndex: 0 }} />
    </div>
  );
}
