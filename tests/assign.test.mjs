// Unit tests for the "Memorie fotografică" symbol assignment (pure code, no emulators).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryMode, symbolAssignments, symbolCategory } from '../src/lib/assign.js';
import { parseSymbolPool } from '../src/lib/utils.js';

const CATEGORIES = `
1: pisică = 3
1: câine = 2
1: cal = 4
2: ciocan = 2
2: cheie = 1
3: banană = 4
3: măr = 2
3: pară = 5
4: minge = 1
4: rachetă = 3`;
const VIDEO5 = `
5: pisică = 2
5: cheie = 3
5: ciocan = 2
5: banană = 1
5: minge = 2
5: cal = 1
5: pară = 2
5: rachetă = 1`;

const mixedPool = parseSymbolPool(CATEGORIES + VIDEO5);
const extraPool = parseSymbolPool(CATEGORIES);

function checkTeam(symbols, pool) {
  assert.equal(symbols.length, 5);
  assert.equal(new Set(symbols.map((s) => s.key)).size, 5, 'no duplicate symbols');
  const cats = symbols.map((s) => symbolCategory(s, pool));
  for (const c of [1, 2, 3, 4]) assert.ok(cats.includes(c), `category ${c} present: ${JSON.stringify(symbols)}`);
  // exactly one symbol per video 1–4, the fifth shares a category
  for (const v of [1, 2, 3, 4]) assert.ok(symbols.some((s) => s.video === v));
  assert.deepEqual(
    symbols.map((s) => s.video),
    [...symbols.map((s) => s.video)].sort((a, b) => a - b),
    'sorted by video'
  );
}

test('modes', () => {
  assert.equal(memoryMode(mixedPool), 'mixed');
  assert.equal(memoryMode(extraPool), 'extra');
  assert.equal(memoryMode(parseSymbolPool('pisică = 3\nciocan = 2')), 'random');
  assert.equal(memoryMode(parseSymbolPool('1: pisică = 3\n2: ciocan = 2\n5: minge = 1')), 'random'); // categories 3, 4 missing
});

test('video 5 symbols take the category of the same name in videos 1–4', () => {
  assert.equal(symbolCategory({ name: 'Pisica', video: 5 }, mixedPool), 1);
  assert.equal(symbolCategory({ name: 'banană', video: 5 }, mixedPool), 3);
  assert.equal(symbolCategory({ name: 'papagal', video: 5 }, mixedPool), null);
});

test('mixed: one symbol per category + one from video 5 with a different name', () => {
  for (let run = 0; run < 50; run++) {
    const teams = symbolAssignments(9, mixedPool);
    assert.equal(teams.length, 9);
    for (const symbols of teams) {
      checkTeam(symbols, mixedPool);
      assert.equal(symbols[4].video, 5);
      const names = symbols.slice(0, 4).map((s) => s.name);
      assert.ok(!names.includes(symbols[4].name), `fifth symbol repeats a name: ${JSON.stringify(symbols)}`);
    }
    // the video-5 categories rotate across teams (9 teams, 4 categories -> each used 2–3 times)
    const counts = [1, 2, 3, 4].map((c) => teams.filter((t) => symbolCategory(t[4], mixedPool) === c).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `category spread ${counts}`);
  }
});

test('extra: without video 5, the fifth is a second symbol from one of the categories', () => {
  for (let run = 0; run < 50; run++) {
    const teams = symbolAssignments(8, extraPool);
    for (const symbols of teams) {
      checkTeam(symbols, extraPool);
      assert.ok(symbols.every((s) => s.video >= 1 && s.video <= 4));
    }
  }
});

test('extra needs a category with 2+ symbols', () => {
  assert.throws(() => symbolAssignments(3, parseSymbolPool('1: a = 1\n2: b = 1\n3: c = 1\n4: d = 1')));
});

test('random mode still hands out 5 symbols', () => {
  const pool = parseSymbolPool('a = 1\nb = 2\nc = 3\nd = 4\ne = 5\nf = 6');
  for (const symbols of symbolAssignments(4, pool)) assert.equal(new Set(symbols.map((s) => s.key)).size, 5);
});
