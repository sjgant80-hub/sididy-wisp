import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Wisp, foldAt, verify, minimalMemory, KAPPA, GOLDEN } from './sididy-wisp.mjs';

test('foldAt forges a fold-signature; different rigs phase-shift the fold', () => {
  const state = { theta: 0.5, complexity: 3 };
  const a = foldAt(state, 0, 12), b = foldAt(state, 6, 12);
  const res = (c) => c.folds.find((f) => f.axis === 17).depth;
  assert.ok(a.folds.some((f) => f.axis === 2) && a.folds.some((f) => f.axis === 17));
  assert.notEqual(res(a), res(b), 'a rig on the far side of the array folds differently');
});

test('verify is the κ-gate: resolving passes, runaway rejected', () => {
  assert.equal(verify({ folds: [{ axis: 2, depth: 2 }, { axis: 17, depth: 8 }] }).valid, true);
  assert.equal(verify({ folds: [{ axis: 2, depth: 40 }, { axis: 17, depth: 2 }] }).valid, false);
  assert.equal(verify({ folds: [] }).valid, false);
});

test('a step lights exactly one rig, folds, and LEAVES it (stored nowhere)', () => {
  const w = new Wisp({ rigs: 12, strategy: 'wisp' });
  const r = w.step();
  assert.equal(r.activeEdge, 0, 'after the step the wisp has moved on — the rig is dark');
  assert.equal(w.maxActive, 1, 'it was lit at exactly one rig during the step');
  assert.equal(w.trail.length, 1);
});

test('naive strategy DEAD-ORBITS on one rig (coverage 1 — the flatline)', () => {
  const w = new Wisp({ rigs: 12, strategy: 'naive' });
  const r = w.run(60);
  assert.equal(r.coverage, 1, 'the stuck wisp never leaves its rig');
});

test('wisp dances across the array and stores as it climbs', () => {
  const w = new Wisp({ rigs: 12, strategy: 'wisp' });
  const r = w.run(120);
  assert.ok(r.coverage >= 9, `wisp visits most rigs (got ${r.coverage}/12)`);
  assert.ok(r.stored > 0, 'stable folds are stored');
});

test('the stored-nowhere invariant holds every step: max active edge is 1, never a cloud', () => {
  const w = new Wisp({ rigs: 12, strategy: 'wisp' });
  const r = w.run(200);
  assert.equal(r.maxActiveEdge, 1, 'present at exactly one live edge, always');
  assert.equal(r.restingActive, 0, 'the array holds nothing at rest');
});

test('the stall guard keeps the wisp on valid, non-repeating rigs, for exactly the requested cycles', () => {
  const N = 12;
  const w = new Wisp({ rigs: N, strategy: 'wisp' });
  w.run(100);
  assert.equal(w.cycle, 100, 'runs exactly `cycles` steps (not one more or fewer)');
  assert.ok(w.trail.every((r) => Number.isInteger(r) && r >= 0 && r < N), 'every lit rig is a valid index (no scan underflow)');
  for (let i = 1; i < w.trail.length; i++) assert.notEqual(w.trail[i], w.trail[i - 1], 'the wisp never lights the same rig twice in a row (the guard bites)');
  assert.equal(w.recent.length, 8, 'the stall-guard memory holds the last 8 rigs');
});

test('the golden succession is deterministic — the wisp dances this exact path (characterization)', () => {
  const w = new Wisp({ rigs: 12, strategy: 'wisp' });
  w.run(16);
  assert.deepEqual(w.trail, [0, 5, 10, 2, 7, 11, 4, 9, 1, 6, 0, 3, 8, 2, 5, 10]);   // pins the stall-guarded golden step
});

test('unbounded strategy runs away — forge grows past the κ-gate', () => {
  const w = new Wisp({ rigs: 12, strategy: 'unbounded' });
  const r = w.run(60);
  assert.ok(r.forgeSeries[r.forgeSeries.length - 1] > r.forgeSeries[0] * 2, 'forge escapes');
  assert.ok(r.rejected > r.stored);
});

test('the REMEMBER organ is injectable — persistence lives in memory, not the rigs', () => {
  const mem = minimalMemory();
  const w = new Wisp({ rigs: 12, strategy: 'wisp', memory: mem });
  w.run(80);
  assert.equal(mem.size, w.stored, 'the injected dodeca-store holds the stable folds');
});

test('constants: KAPPA = 1/φ, GOLDEN = the golden angle', () => {
  assert.ok(Math.abs(KAPPA - 0.6180339887) < 1e-9);
  assert.ok(Math.abs(GOLDEN - 2.399963229728653) < 1e-12);
});
