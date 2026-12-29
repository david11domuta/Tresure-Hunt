import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spreadPick } from '../src/lib/assign.js';
import { cipherKey, codeSum, compactAnswer, encodeRomanian, formatDuration, parseCipherList, parseQrPayload, parseSymbolPool, randomCode } from '../src/lib/utils.js';
import { ALL_TASKS, QR_COUNT, ZONES, memberView, qrLabel, teamZoneOrder, zoneUnlockState } from '../src/data/zones.js';
import { TARGETS, currentTarget, teamTargetOrder, visibleTargets } from '../src/data/map.js';

const done = (zone) => Object.fromEntries(ZONES[zone].tasks.map((t) => [t.id, { status: 'submitted' }]));

test('cipher: Romanian alphabet, key and sum', () => {
  const code = encodeRomanian('Tubal-Cain');
  assert.equal(code, '24-26-4-1-15 · 5-1-11-17');
  assert.equal(cipherKey(code), '24_26_4_1_15_5_1_11_17');
  assert.equal(codeSum(encodeRomanian('Metusala')), 112);
  assert.equal(compactAnswer('Maher-Șalal-Haș-Baz'), 'MAHERSALALHASBAZ');
});

test('cipher and symbol lists are parsed', () => {
  assert.deepEqual(parseCipherList('Obadia | 18-4-1-6-11-1\n\nfără cod'), [{ name: 'Obadia', code: '18-4-1-6-11-1', key: '18_4_1_6_11_1', sum: 41 }]);
  assert.deepEqual(parseSymbolPool('1: pisică = 3'), [{ key: '1|pisică', name: 'pisică', video: 1, count: 3 }]);
});

test('QR payload', () => {
  assert.deepEqual(parseQrPayload('https://x.web.app/qr/3-AbCdEfGh'), { index: 3, token: 'AbCdEfGh' });
  for (const bad of ['', null, '0-AbCdEfGh', '3-abc', 'https://x.web.app/3-AbCdEfGh']) assert.equal(parseQrPayload(bad), null);
});

test('QR labels: two codes for each target', () => {
  assert.equal(QR_COUNT, TARGETS.length * 2);
  assert.equal(qrLabel(1), '1.2');
  assert.equal(qrLabel(5), '1.1');
  assert.equal(new Set(Array.from({ length: QR_COUNT }, (_, i) => qrLabel(i + 1))).size, QR_COUNT);
});

test('join codes: 6 unambiguous characters', () => {
  for (let i = 0; i < 10000; i++) assert.match(randomCode(6), /^[A-HJ-NP-Z2-9]{6}$/);
});

test('duration format', () => {
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(3661), '1:01:01');
  assert.equal(formatDuration(null), '–');
});

test('zones unlock in order', () => {
  assert.deepEqual(zoneUnlockState({}, {}), [true, false, false]);
  assert.deepEqual(zoneUnlockState({}, done(0)), [true, true, false]);
  assert.deepEqual(zoneUnlockState({}, done(0), { autoUnlock: false }), [true, false, false]);
  assert.deepEqual(zoneUnlockState({ openStage: 1 }, {}), [true, true, false]);
  assert.deepEqual(zoneUnlockState({}, {}, { openZone: 2 }), [true, true, true]);
  assert.deepEqual(zoneUnlockState({ zoneOrder: [2, 0, 1] }, {}), [false, false, true]);
  assert.deepEqual(teamZoneOrder({ zoneOrder: [0, 0, 1] }), [0, 1, 2]);
});

test('targets appear one at a time in the team order', () => {
  const team = { targetOrder: [2, 0, 1, 3] };
  assert.equal(currentTarget(team), 2);
  assert.equal(currentTarget(team, { o3: {} }), 0);
  assert.deepEqual(visibleTargets(team, { o3: {} }), [TARGETS[0], TARGETS[2]]);
  assert.equal(currentTarget(team, { o1: {}, o2: {}, o3: {}, o4: {} }), undefined);
  assert.deepEqual(teamTargetOrder({ targetOrder: [1, 1] }), [0, 1, 2, 3]);
});

test('roles decide what a member sees in the village', () => {
  const team = { roles: { 0: 'navigator', 1: 'fotograf' } };
  assert.equal(memberView(team, 0).map, true);
  assert.deepEqual(memberView(team, 1).tasks, ['grup', 'obiective']);
  assert.deepEqual(memberView(team, 0).tasks, []);
  assert.deepEqual(memberView(team, 2).tasks, []);
});

test('task and slot ids are unique', () => {
  assert.equal(new Set(ALL_TASKS.map((t) => t.id)).size, ALL_TASKS.length);
  for (const t of ALL_TASKS) assert.equal(new Set((t.slots || []).map((s) => s.id)).size, (t.slots || []).length, t.id);
});

test('stress: 500 teams, items stay evenly used', () => {
  const items = Array.from({ length: 23 }, (_, i) => i);
  for (let run = 0; run < 20; run++) {
    const teams = spreadPick(items, 500, 5);
    const used = items.map(() => 0);
    for (const t of teams) {
      assert.equal(new Set(t).size, 5);
      t.forEach((i) => used[i]++);
    }
    assert.ok(Math.max(...used) - Math.min(...used) <= 1);
  }
});
