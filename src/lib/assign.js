// Pure assignment helpers (no Firebase), so they can be unit-tested with `node --test`.
import { MEMORY_CATEGORY_COUNT, MEMORY_VIDEO_COUNT, SYMBOLS_PER_TEAM } from '../data/zones.js';
import { normalizeText, shuffle } from './utils.js';

/** Gives each team `count` distinct items, using every item about equally often. */
export function spreadPick(items, teamCount, count) {
  if (items.length < count) throw new Error(`Lista are ${items.length} elemente; e nevoie de cel puțin ${count}.`);
  const used = new Map(items.map((_, i) => [i, 0]));
  return Array.from({ length: teamCount }, () => {
    const order = shuffle(items.map((_, i) => i)).sort((a, b) => used.get(a) - used.get(b));
    const chosen = order.slice(0, count);
    chosen.forEach((i) => used.set(i, used.get(i) + 1));
    return shuffle(chosen).map((i) => items[i]);
  });
}

const CATEGORY_VIDEOS = Array.from({ length: MEMORY_CATEGORY_COUNT }, (_, i) => i + 1);
const MIXED_VIDEO = MEMORY_VIDEO_COUNT; // video 5: objects from every category

/**
 * How symbols are handed out, given the pool [{ key, name, video, count }]:
 *   'mixed'    – videos 1–4 (categories) + video 5 all have symbols: one per category + one from video 5
 *   'extra'    – only videos 1–4 have symbols: one per category + a second one from one of the categories
 *   'random'   – no (complete) video numbers: SYMBOLS_PER_TEAM random symbols from the whole list
 */
export function memoryMode(pool) {
  if (!CATEGORY_VIDEOS.every((v) => pool.some((p) => p.video === v))) return 'random';
  return pool.some((p) => p.video === MIXED_VIDEO) ? 'mixed' : 'extra';
}

/** Category (1–4) of a symbol: its video, or for video 5 the video of a same-named symbol. */
export function symbolCategory(sym, pool) {
  if (CATEGORY_VIDEOS.includes(sym.video)) return sym.video;
  const twin = pool.find((p) => CATEGORY_VIDEOS.includes(p.video) && normalizeText(p.name) === normalizeText(sym.name));
  return twin ? twin.video : null;
}

const toTeam = (p) => ({ key: p.key, name: p.name, video: p.video || null });

/** Picks the candidate with the lowest score tuple; ties are broken randomly. */
function pickBest(candidates, score) {
  const cmp = (a, b) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  };
  return shuffle(candidates)
    .map((c) => ({ c, s: score(c) }))
    .sort((x, y) => cmp(x.s, y.s))[0].c;
}

/**
 * Symbols for "Memorie fotografică": SYMBOLS_PER_TEAM per team.
 * With video numbers, every team gets one symbol from each category (videos 1–4), and a fifth one that
 * shares a category with one of those: from video 5 if it has symbols (preferring a name the team doesn't
 * already have), otherwise a second symbol from one of videos 1–4. Usage and categories are spread evenly.
 */
export function symbolAssignments(teamCount, pool) {
  const mode = memoryMode(pool);
  if (mode === 'random') return spreadPick(pool, teamCount, SYMBOLS_PER_TEAM).map((list) => list.map(toTeam));

  const perCategory = CATEGORY_VIDEOS.map((v) => spreadPick(pool.filter((p) => p.video === v), teamCount, 1));
  const base = Array.from({ length: teamCount }, (_, t) => perCategory.map((byTeam) => byTeam[t][0]));

  const extraPool = mode === 'mixed' ? pool.filter((p) => p.video === MIXED_VIDEO) : pool.filter((p) => CATEGORY_VIDEOS.includes(p.video));
  if (mode === 'extra' && !CATEGORY_VIDEOS.some((v) => pool.filter((p) => p.video === v).length >= 2)) {
    throw new Error('Pentru al 5-lea simbol e nevoie de simboluri pentru videoclipul 5 sau de cel puțin 2 simboluri într-una din categorii.');
  }
  const usage = new Map(extraPool.map((p) => [p.key, 0]));
  const categoryUsage = new Map(CATEGORY_VIDEOS.map((v) => [v, 0]));

  return base.map((mine) => {
    const myKeys = new Set(mine.map((p) => p.key));
    const myNames = new Set(mine.map((p) => normalizeText(p.name)));
    const candidates = extraPool.filter((p) => !myKeys.has(p.key));
    const extra = pickBest(candidates, (p) => [
      myNames.has(normalizeText(p.name)) ? 1 : 0, // don't ask for the same object twice
      categoryUsage.get(symbolCategory(p, pool)) ?? 0,
      usage.get(p.key),
    ]);
    usage.set(extra.key, usage.get(extra.key) + 1);
    const cat = symbolCategory(extra, pool);
    if (cat) categoryUsage.set(cat, categoryUsage.get(cat) + 1);
    return [...mine, extra].sort((a, b) => a.video - b.video).map(toTeam);
  });
}
