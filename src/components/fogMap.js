import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CENTER, TARGETS } from '../data/map.js';

/** Harta cu "ceață". setPoints = locurile descoperite, setFog = pornește/oprește ceața. */
export function createFogMap(element) {
  const map = L.map(element, { zoomAnimation: false }).setView(MAP_CENTER, 16);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  const fog = L.DomUtil.create('canvas', '', map.getContainer());
  fog.style.cssText = 'position:absolute;inset:0;z-index:450;pointer-events:none';
  let points = [];
  let visible = true;

  function draw() {
    const { x, y } = map.getSize();
    fog.width = x;
    fog.height = y;
    if (!visible) return;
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

  return {
    map,
    setPoints(value) {
      points = value;
      draw();
    },
    setFog(value) {
      visible = value;
      draw();
    },
    remove() {
      map.remove();
      fog.remove();
    },
  };
}
