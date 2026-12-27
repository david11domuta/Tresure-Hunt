export const MAP_CENTER = [45.8029, 21.9987];
export const TARGET_RADIUS_M = 30; // cât de aproape trebuie să ajungă echipa

// În ordinea în care trebuie parcurse (indiciul 1 = prima țintă).
export const TARGETS = [
  { lat: 45.80803933191007, lng: 22.00093755607188 },
  { lat: 45.802700169059825, lng: 21.99489017021266 }, // biserica ortodoxă
  { lat: 45.79878588226218, lng: 21.99431401685642 },
  { lat: 45.80267942909447, lng: 22.00135302996177 },
];

/** Ordinea în care o echipă primește indiciile (indici în TARGETS). O setează adminul. */
export function teamTargetOrder(team) {
  const order = team?.targetOrder;
  const valid = Array.isArray(order) && order.length === TARGETS.length && TARGETS.every((_, i) => order.includes(i));
  return valid ? order : TARGETS.map((_, i) => i);
}

/** Țintele pe care echipa le vede deja pe hartă: cele scanate și cea curentă. */
export function visibleTargets(team, qrScans) {
  const scanned = (i) => qrScans.some((s) => s.index === i + 1);
  const current = teamTargetOrder(team).find((i) => !scanned(i));
  return TARGETS.filter((_, i) => scanned(i) || i === current);
}
