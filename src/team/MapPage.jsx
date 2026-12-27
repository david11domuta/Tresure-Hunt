import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase.js';
import { useTeam } from './TeamContext.jsx';
import { MAP_CENTER, TARGETS } from '../data/map.js';
import { Notice } from '../components/ui.jsx';

export default function MapPage() {
  const { teamId } = useTeam();
  const ref = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const map = L.map(ref.current, { zoomAnimation: false }).setView(MAP_CENTER, 16);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    const fog = L.DomUtil.create('canvas', '', map.getContainer());
    fog.style.cssText = 'position:absolute;inset:0;z-index:450;pointer-events:none';
    let points = [];

    function draw() {
      const { x, y } = map.getSize();
      fog.width = x;
      fog.height = y;
      const ctx = fog.getContext('2d');
      ctx.fillStyle = 'rgba(8, 9, 25, 0.92)';
      ctx.fillRect(0, 0, x, y);
      ctx.globalCompositeOperation = 'destination-out';
      const pxPerM = 100 / map.distance(map.containerPointToLatLng([0, 0]), map.containerPointToLatLng([100, 0]));

      const hole = ({ lat, lng }, meters, alpha) => {
        const p = map.latLngToContainerPoint([lat, lng]);
        const r = meters * pxPerM;
        const g = ctx.createRadialGradient(p.x, p.y, r / 2, p.x, p.y, r);
        g.addColorStop(0, `rgba(0,0,0,${alpha})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
        ctx.fill();
      };

      TARGETS.forEach((t) => hole(t, 60, 0.4)); // ținte: luminate slab
      points.forEach((p) => hole(p, 35, 1)); // parcurs: descoperit
    }

    map.on('move zoom resize', draw);
    draw();

    const unsub = onSnapshot(collection(db, 'teams', teamId, 'trail'), (qs) => {
      points = qs.docs.map((d) => d.data());
      draw();
    });

    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setError('');
        if (coords.accuracy > 40) return; // semnal prea imprecis
        const { latitude: lat, longitude: lng } = coords;
        map.panTo([lat, lng]);
        const id = `${lat.toFixed(4)}_${lng.toFixed(4)}`;
        setDoc(doc(db, 'teams', teamId, 'trail', id), { lat, lng }).catch(() => {});
      },
      () => setError('Activează locația pentru această pagină.'),
      { enableHighAccuracy: true }
    );

    return () => {
      navigator.geolocation.clearWatch(watch);
      unsub();
      map.remove();
      fog.remove();
    };
  }, [teamId]);

  return (
    <div className="stack">
      {error && <Notice tone="bad">{error}</Notice>}
      <div ref={ref} style={{ height: '70vh',zIndex: 0 }} />
    </div>
  );
}