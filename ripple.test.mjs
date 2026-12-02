// ripple.test.mjs — the wisp as a ripple: blooms, the seam, the golden order, and one live edge at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Ripple, { Ripple as R2, RING, REQUIRED, KAPPA, bloom, ringsOf, seam, order, minimalMemory } from './ripple.mjs';
import { goldenOrder } from './vendor/the-wisp/wisp.mjs';

const ALL = ['readme', 'notice', 'llms', 'page', 'gate', 'landed', 'verified'];
const GOOD = ['readme', 'notice', 'gate', 'landed', 'verified'];

test('the seven rings sit on the seven primes, and five are required', () => {
  assert.deepEqual(RING, ALL);
  assert.deepEqual(REQUIRED, GOOD);
  assert.equal(Ripple, R2);
  assert.equal(KAPPA.toFixed(6), '0.618034');
  assert.deepEqual(ALL.map((r) => bloom([r])), [2, 3, 5, 7, 11, 13, 17]);
});

test('bloom ⇄ ringsOf is lossless over all 128 ring sets, and garbage folds to nothing', () => {
  for (let m = 0; m < 128; m++) {
    const set = ALL.filter((_, i) => m & (1 << i));
    assert.deepEqual(ringsOf(bloom(set)), set, JSON.stringify(set));
  }
  assert.equal(bloom(['readme', 'gate']), 22);
  assert.equal(bloom(ALL), 510510);
  assert.equal(bloom([]), 1);
  assert.equal(bloom(['readme', 'readme', 'nonsense', 7, null]), 2, 'repeats and unknown names add nothing');
  assert.equal(bloom('readme'), 1); assert.equal(bloom(null), 1);
  assert.deepEqual(ringsOf(22), ['readme', 'gate']);
  assert.deepEqual(ringsOf(4), [], '4 is not squarefree: not a bloom');
  assert.deepEqual(ringsOf(19), [], '19 is outside the seven rings');
  assert.deepEqual(ringsOf('x'), []); assert.deepEqual(ringsOf(1), []);
});

test('the seam: every ring that applies must be lit; the required ones always apply', () => {
  assert.deepEqual(seam([], GOOD), { forge: 5, resolve: 5, missing: [], kappa: 1, valid: true });
  const s = seam(['llms'], GOOD);
  assert.deepEqual([s.forge, s.resolve, s.missing, s.valid], [6, 5, ['llms'], false]);
  assert.equal(s.kappa, 5 / 6);
  const t = seam(['page', 'llms'], ['readme', 'notice', 'landed', 'verified', 'page', 'llms']);
  assert.deepEqual(t.missing, ['gate'], 'a failed gate is named even when everything else landed');
  assert.equal(t.valid, false);
  assert.deepEqual(seam(null, null).missing, GOOD);
  assert.equal(seam(null, null).kappa, 0);
  assert.equal(seam(undefined, ['page', ...GOOD]).resolve, 5, 'a lit ring that does not apply is not counted');
  assert.deepEqual(seam(['nonsense'], GOOD).forge, 5);
});

test('order: distinct names, sorted, then golden succession over every repo', () => {
  assert.deepEqual(order(['c', 'a', 'b', 'a', '', null, 3]), ['a', 'c', 'b']);
  const names = Array.from({ length: 13 }, (_, i) => 'r' + String(i).padStart(2, '0'));
  const o = order([...names].reverse());
  assert.deepEqual(o, goldenOrder(13).map((i) => names[i]));
  assert.deepEqual([...o].sort(), names, 'every repo is visited exactly once');
  assert.notDeepEqual(o, names, 'not a plain sweep');
  assert.deepEqual(order('abc'), []); assert.deepEqual(order(undefined), []);
});

test('minimalMemory keeps what it is given', () => {
  const m = minimalMemory();
  assert.equal(m.size, 0); m.store({ a: 1 }); m.store({ b: 2 });
  assert.equal(m.size, 2); assert.deepEqual(m.items, [{ a: 1 }, { b: 2 }]);
});

const fakeFold = (bad = new Set(), extra = {}) => async (name) => {
  if (extra[name]) return extra[name];
  if (bad.has(name)) return { applies: ['page'], lit: ['readme', 'notice', 'page', 'landed', 'verified'], why: 'its own tests failed', commit: null };
  return { applies: ['page'], lit: ['readme', 'notice', 'page', 'gate', 'landed', 'verified'], why: '', commit: 'c-' + name };
};

test('a ripple lands where the seam holds, holds what fails, and goes on', async () => {
  const stored = [];
  const mem = { store(m) { stored.push(m); return m; } };
  const r = new Ripple({ nodes: ['a', 'b', 'c', 'd'], memory: mem, change: 'dsi-credit' });
  const rep = await r.run(fakeFold(new Set(['c'])));
  assert.deepEqual(rep.held, ['c']);
  assert.deepEqual([...rep.landed].sort(), ['a', 'b', 'd']);
  assert.equal(rep.total, 4); assert.equal(rep.visited, 4); assert.equal(rep.change, 'dsi-credit');
  assert.deepEqual(rep.records.map((x) => x.repo), r.order);
  assert.equal(stored.length, 3, 'only what landed is remembered');
  assert.equal(stored[0].text, `dsi-credit landed at ${rep.landed[0]}`);
  assert.equal(stored[0].sig.valid, true);
  const c = rep.records.find((x) => x.repo === 'c');
  assert.deepEqual([c.valid, c.missing, c.why, c.commit], [false, ['gate'], 'its own tests failed', null]);
  assert.equal(c.bloom, bloom(['readme', 'notice', 'page', 'landed', 'verified']));
  assert.equal(c.applies, bloom(['page', ...GOOD]));
  const a = rep.records.find((x) => x.repo === 'a');
  assert.deepEqual([a.valid, a.commit, a.kappa], [true, 'c-a', 1]);
  assert.equal(a.bloom, 2 * 3 * 7 * 11 * 13 * 17);
});

test('one live edge, then dark: the repo it lit keeps nothing of the wisp', async () => {
  const r = new Ripple({ nodes: ['x', 'y'] });
  let during = null;
  await r.visit('x', async () => { during = r.active.size; return { lit: GOOD }; });
  assert.equal(during, 1);
  assert.equal(r.maxActive, 1); assert.equal(r.active.size, 0);
  const rep = r.report();
  assert.equal(rep.maxActiveEdge, 1); assert.equal(rep.restingActive, 0);
  assert.deepEqual(r.trail, ['x']);
  assert.equal(r.mem.size, 1, 'the default memory kept the landing');
});

test('a fold that throws, returns nothing, or is missing is held with its reason', async () => {
  const r = new Ripple({ nodes: ['p', 'q', 's', 't'], memory: { nope: 1 }, change: 7 });
  assert.equal(r.change, '');
  const p = await r.visit('p', async () => { throw new Error('clone failed'); });
  assert.equal(p.why, 'the fold threw: clone failed'); assert.equal(p.valid, false);
  const q = await r.visit('q', async () => { throw 'bare'; });
  assert.equal(q.why, 'the fold threw: bare');
  const s = await r.visit('s', async () => null);
  assert.equal(s.why, 'the fold returned nothing'); assert.deepEqual(s.missing, GOOD);
  const t = await r.visit('t', 'not a function');
  assert.equal(t.why, 'the fold returned nothing');
  const u = await r.visit('u', async () => ({ lit: GOOD, why: 42, commit: 9 }));
  assert.deepEqual([u.valid, u.why, u.commit], [true, '', null]);
  assert.deepEqual(r.held, ['p', 'q', 's', 't']); assert.deepEqual(r.landed, ['u']);
  assert.equal(r.mem.size, 1, 'a memory with no store() is replaced by the minimal one');
});

test('the walk is alive on a golden order, and an empty ripple is not', async () => {
  const many = new Ripple({ nodes: Array.from({ length: 40 }, (_, i) => 'n' + i) });
  assert.equal(many.report().alive, true);
  assert.equal(new Ripple({ nodes: ['a', 'b'] }).report().alive, true, 'under eight repos counts as alive');
  const none = new Ripple();
  assert.equal(none.report().alive, false);
  assert.deepEqual(await none.run(fakeFold()), { change: '', total: 0, visited: 0, landed: [], held: [], records: [], maxActiveEdge: 0, restingActive: 0, alive: false });
});
