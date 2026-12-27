import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CENTER, TARGETS } from '../data/map.js';

const FOG = 1; // opacitatea ceții
const TARGET_VISIBLE = 0.3; // cât se vede din hartă la ținte (0 = nimic, 1 = tot)
const TARGET_LIGHT_M = 60; // raza zonei luminate, în metri
const REVEAL_M = 35; // raza descoperită în jurul navigatorului, în metri

/** Harta cu "ceață". setPoints = locurile descoperite, setFog = pornește/oprește ceața. */
export function createFogMap(element) {
  const map = L.map(element, { zoomAnimation: false }).setView(MAP_CENTER, 16);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  // Ceața stă în mapPane, peste hartă (z 450) dar sub panoul 'sus' (z 460), unde punem punctele de pe hartă.
  const fog = L.DomUtil.create('canvas', '', map.getPane('mapPane'));
  fog.style.cssText = 'position:absolute;left:0;top:0;z-index:450;pointer-events:none';
  map.createPane('sus').style.zIndex = 460;
  let points = [];
  let targets = TARGETS;
  let visible = true;

  function draw() {
    const { x, y } = map.getSize();
    fog.width = x;
    fog.height = y;
    L.DomUtil.setPosition(fog, map.containerPointToLayerPoint([0, 0]));
    if (!visible) return;
    const ctx = fog.getContext('2d');
    ctx.fillStyle = `rgba(8, 9, 25, ${FOG})`;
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

    targets.forEach((t) => hole(t, TARGET_LIGHT_M, 1 - (1 - TARGET_VISIBLE) / FOG)); // ținte: luminate slab
    points.forEach((p) => hole(p, REVEAL_M, 1)); // parcurs: descoperit
  }

  map.on('move zoom resize', draw);
  draw();

  return {
    map,
    setPoints(value) {
      points = value;
      draw();
    },
    setTargets(value) {
      targets = value;
      draw();
    },
    setFog(value) {
      visible = value;
      draw();
    },
    remove() {
      map.remove();
    },
  };
}
