import { updateTeam } from './actions.js';
import { ZONES, teamZoneOrder } from '../data/zones.js';
import { errorMessage } from '../lib/utils.js';

const permutations = (list) =>
  list.length < 2 ? [list] : list.flatMap((x) => permutations(list.filter((y) => y !== x)).map((rest) => [x, ...rest]));

const ORDERS = permutations(ZONES.map((_, i) => i));

/** Alege zona de start și ordinea zonelor pentru o echipă. */
export default function ZoneOrderSelect({ team }) {
  return (
    <select
      aria-label={`Traseul echipei ${team.name}`}
      style={{ width: 'auto' }}
      value={teamZoneOrder(team).join('')}
      onChange={(e) =>
        updateTeam(team.id, { zoneOrder: [...e.target.value].map(Number) }).catch((err) => alert(errorMessage(err)))
      }
    >
      {ORDERS.map((o) => (
        <option key={o.join('')} value={o.join('')}>
          {o.map((i) => ZONES[i].short).join(' → ')}
        </option>
      ))}
    </select>
  );
}
