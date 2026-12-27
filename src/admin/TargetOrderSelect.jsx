import { updateTeam } from './actions.js';
import { TARGETS, teamTargetOrder } from '../data/map.js';
import { errorMessage } from '../lib/utils.js';

const permutations = (list) =>
  list.length < 2 ? [list] : list.flatMap((x) => permutations(list.filter((y) => y !== x)).map((rest) => [x, ...rest]));

const ORDERS = permutations(TARGETS.map((_, i) => i));

/** Alege ordinea în care echipa merge la ținte. */
export default function TargetOrderSelect({ team }) {
  return (
    <select
      aria-label={`Ordinea țintelor pentru ${team.name}`}
      style={{ width: 'auto' }}
      value={teamTargetOrder(team).join(',')}
      onChange={(e) =>
        updateTeam(team.id, { targetOrder: e.target.value.split(',').map(Number) }).catch((err) => alert(errorMessage(err)))
      }
    >
      {ORDERS.map((o) => (
        <option key={o.join(',')} value={o.join(',')}>
          {o.map((i) => i + 1).join(' → ')}
        </option>
      ))}
    </select>
  );
}
