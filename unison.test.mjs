// unison.test.mjs — the three organs agree on every state, and the fold travels in LIGHT and comes back exact.
// LIGHT is the real kernel (konomi-tongue/light/vault.mjs): LIGHT_DIR points at that folder; CI clones it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { RINGS, foldSubset } from './vendor/geometric-computer/fold.mjs';
import { bloomVector, foldNumber, numberToSequence } from './vendor/konomigami-lib/index.mjs';
import U, { stateOf, agree, bloomOf, encodeFolds, decodeFolds, carry } from './unison.mjs';

const ID_OK = /^[A-Za-z0-9._:\/-]{1,200}$/;
const dir = process.env.LIGHT_DIR || '../konomi-tongue/light';
const LIGHT = await import(pathToFileURL(resolve(dir, 'vault.mjs')).href);   // no LIGHT, no pass: the import throws

const ALL = [];
for (let m = 0; m < 128; m++) ALL.push(RINGS.map((p, i) => (m & (1 << i) ? p : 0)).filter(Boolean));

test('konomigami and the fold codec agree on all 128 states, both ways', () => {
  assert.equal(U.agree, agree);
  let n = 0;
  for (const lit of ALL) {
    const b = foldSubset(lit);
    assert.equal(agree(b), true, 'agree ' + b);
    const s = stateOf(b);
    assert.deepEqual(s.rings, lit);
    assert.equal(foldNumber(s.vec), b, 'the algebra folds the vector to the same integer');
    assert.deepEqual(bloomVector(b), s.vec);
    assert.equal(s.seq, numberToSequence(b));
    assert.equal(s.seq.length, lit.length, 'one glyph per lit ring');
    n++;
  }
  assert.equal(n, 128);
});

test('non-blooms are refused by all three: squares, off-ring primes, zero, the shield, junk', () => {
  for (const x of [0, -1, 4, 9, 19, 127, 1.5, NaN, Infinity, '6', null, undefined, {}, [], 510511, 2 * 510510]) {
    assert.equal(agree(x), false, String(x));
    assert.equal(stateOf(x), null, String(x));
  }
  assert.equal(agree(1), true, 'the empty state is the unit');
  assert.equal(agree(510510), true, 'the full state');
});

test('bloomOf: seven ring bits through the algebra equal the fold codec', () => {
  assert.equal(bloomOf([1, 0, 0, 0, 0, 0, 0]), 2);
  assert.equal(bloomOf([0, 0, 0, 0, 0, 0, 0]), 1);
  assert.equal(bloomOf([1, 1, 1, 1, 1, 1, 1]), 510510);
  assert.equal(bloomOf([true, false, 'x', 0, null, 1, 1]), 2 * 5 * 13 * 17);
  assert.equal(bloomOf([1, 1]), null);
  assert.equal(bloomOf('nope'), null);
  assert.equal(bloomOf(null), null);
  assert.equal(bloomOf([1, 1, 1, 1, 1, 1, 1, 1]), null);
});

test('a fold travels in LIGHT and comes back the same, for every state, and for the empty list', () => {
  const recs = ALL.map((lit, i) => ({ id: 'repo/' + i, bloom: foldSubset(lit) }));
  const r = carry(recs, LIGHT);
  assert.equal(r.ok, true, r.why);
  assert.deepEqual(r.records, recs);
  assert.ok(r.lightBytes > 0 && r.plainBytes > 0);
  assert.equal(carry([], LIGHT).ok, true);
  const one = carry([{ id: 'a', bloom: 22 }], LIGHT);
  assert.equal(one.ok, true);
  assert.deepEqual(one.records, [{ id: 'a', bloom: 22 }]);
});

test('encode/decode: the wire is "id<TAB>bloom", strict', () => {
  const bytes = encodeFolds([{ id: 'x', bloom: 6 }, { id: 'y.z', bloom: 510510 }]);
  assert.equal(new TextDecoder().decode(bytes), 'x\t6\ny.z\t510510');
  assert.deepEqual(decodeFolds(bytes), [{ id: 'x', bloom: 6 }, { id: 'y.z', bloom: 510510 }]);
  assert.deepEqual(decodeFolds(new Uint8Array(0)), []);
  const t = (s) => new TextEncoder().encode(s);
  for (const bad of ['x\t4', 'x\t19', 'x', 'x\t', '\t6', 'x\t6\n', 'x\t06x', 'a b\t6', 'x\t6\n\ny\t6']) assert.equal(decodeFolds(t(bad)), null, JSON.stringify(bad));
  assert.equal(decodeFolds(new Uint8Array([0xff, 0xfe])), null, 'not utf-8');
  assert.equal(decodeFolds('x\t6'), null);
  assert.equal(encodeFolds([{ id: 'has space', bloom: 6 }]), null);
  assert.equal(encodeFolds([{ id: 'x', bloom: 4 }]), null);
  assert.equal(encodeFolds([null]), null);
  assert.equal(encodeFolds('x'), null);
  assert.equal(encodeFolds([{ id: 'a'.repeat(200), bloom: 6 }]) instanceof Uint8Array, true);
  assert.equal(encodeFolds([{ id: 'a'.repeat(201), bloom: 6 }]), null);
});

test('carry refuses a LIGHT that lies, a missing LIGHT and bad records, each for its own reason, and never throws', () => {
  const recs = [{ id: 'a', bloom: 6 }];
  const swap = (f) => ({ pack: LIGHT.pack, unpack: (v, d) => { const u = LIGHT.unpack(v, d); f(u); return u; } });
  const why = (light, r = recs) => { const x = carry(r, light); assert.equal(x.ok, false); return x.why; };
  const T = (s) => new TextEncoder().encode(s);
  assert.equal(why(swap((u) => { u.entries[0].bytes = T('a\t4'); })), 'what LIGHT gave back is not a set of folds');
  assert.equal(why(swap((u) => { u.entries[0].bytes = T('b\t6'); })), 'the records did not come back the same');
  assert.equal(why(swap((u) => { u.entries[0].bytes = T('a\t30'); })), 'the records did not come back the same');
  assert.equal(why(swap((u) => { u.entries[0].bytes = T('a\t6\na\t6'); })), 'the records did not come back the same');
  assert.equal(why(swap((u) => { u.entries[0].path = 'other'; })), 'LIGHT gave back the wrong entries');
  assert.equal(why(swap((u) => { u.entries.push(u.entries[0]); })), 'LIGHT gave back the wrong entries');
  assert.equal(why(swap((u) => { u.entries[0] = null; })), 'LIGHT gave back the wrong entries');
  assert.equal(why(swap((u) => { u.entries = 'x'; })), 'LIGHT would not unpack it');
  assert.equal(why(swap((u) => { u.ok = 1; })), 'LIGHT would not unpack it');
  assert.equal(why({ pack: () => ({ ok: false }), unpack: LIGHT.unpack }), 'LIGHT would not pack it');
  assert.equal(why({ pack: () => ({ ok: 1, bytes: new Uint8Array(1) }), unpack: LIGHT.unpack }), 'LIGHT would not pack it');
  assert.equal(why({ pack: () => ({ ok: true, bytes: [] }), unpack: LIGHT.unpack }), 'LIGHT would not pack it');
  assert.equal(why({ pack: () => null, unpack: LIGHT.unpack }), 'LIGHT would not pack it');
  assert.equal(why({ pack: () => { throw new Error('x'); }, unpack: LIGHT.unpack }), 'LIGHT would not pack it');
  assert.equal(why({ pack: LIGHT.pack, unpack: () => ({ ok: false }) }), 'LIGHT would not unpack it');
  assert.equal(why({ pack: LIGHT.pack, unpack: () => null }), 'LIGHT would not unpack it');
  assert.equal(why({ pack: LIGHT.pack, unpack: () => { throw new Error('boom'); } }), 'LIGHT would not unpack it');
  for (const bad of [null, {}, { pack: LIGHT.pack }, { unpack: LIGHT.unpack }, 'x', 3]) assert.equal(why(bad), 'no LIGHT given');
  assert.equal(why({ pack: 1, unpack: LIGHT.unpack }), 'no LIGHT given');
  assert.equal(why({ pack: LIGHT.pack, unpack: 1 }), 'no LIGHT given');
  for (const r of [[{ id: 'a', bloom: 4 }], 'x', 7, [null], [{ id: 5, bloom: 6 }], [{ id: 'a b', bloom: 6 }], [{ bloom: 6 }]]) assert.equal(why(LIGHT, r), 'a record is not an id with a bloom all three organs agree on');
});

test('fuzz: garbage into every export never throws', () => {
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const junk = () => { const k = Math.floor(rnd() * 8); return [null, undefined, NaN, -1, 'x', {}, [1, 2], new Uint8Array([1, 2, 3]), rnd() * 1e9][k] ?? rnd(); };
  for (let i = 0; i < 400; i++) {
    const a = junk(), b = junk();
    for (const f of [() => stateOf(a), () => agree(a), () => bloomOf(a), () => encodeFolds(a), () => decodeFolds(a), () => carry(a, b), () => carry([a], LIGHT), () => carry([{ id: 'q', bloom: a }], LIGHT)]) assert.doesNotThrow(f);
    const bytes = new Uint8Array(Math.floor(rnd() * 30)).map(() => Math.floor(rnd() * 256));
    assert.doesNotThrow(() => decodeFolds(bytes));
  }
});

test('foldsOfRipple: ripple records become folds with safe ids; records without an agreed bloom are left out', () => {
  const recs = [{ repo: 'a', bloom: 6 }, { repo: 'b c', bloom: 510510 }, { repo: 'd', bloom: 4 }, { repo: 'e', bloom: 'x' }, null, 3, { repo: 'f', bloom: 1 }];
  assert.deepEqual(U.foldsOfRipple('dsi credit', recs), [{ id: 'dsi-credit:a', bloom: 6 }, { id: 'dsi-credit:b-c', bloom: 510510 }, { id: 'dsi-credit:f', bloom: 1 }]);
  assert.deepEqual(U.foldsOfRipple('x', null), []);
  assert.deepEqual(U.foldsOfRipple('x', 'abc'), []);
  assert.equal(U.foldsOfRipple('c'.repeat(300), [{ repo: 'a', bloom: 6 }])[0].id.length, 200);
  assert.equal(U.foldsOfRipple('x', [{ repo: 'a', bloom: 6 }]).every((f) => ID_OK.test(f.id)), true);
});

test('stampLine: exact through the real LIGHT carries the folds; a lying LIGHT leaves exact false and no folds', () => {
  const folds = [{ id: 'r:a', bloom: 6 }, { id: 'r:b', bloom: 30 }];
  const l = U.stampLine(folds, LIGHT, { id: 'ripple:r', by: 'ripple' });
  assert.equal(l.exact, true); assert.equal(l.n, 2); assert.equal(l.by, 'ripple'); assert.equal(l.id, 'ripple:r');
  assert.deepEqual(l.folds, [['r:a', 6], ['r:b', 30]]);
  assert.ok(l.light > 0 && l.plain > 0);
  const liar = { pack: LIGHT.pack, unpack: (v, d) => { const u = LIGHT.unpack(v, d); u.entries[0].bytes = new TextEncoder().encode('r:a\t6'); return u; } };
  const bad = U.stampLine(folds, liar, { by: 'ripple' });
  assert.deepEqual([bad.exact, bad.light, bad.plain, bad.folds, bad.n, bad.by], [false, null, null, null, 2, 'ripple']);
  assert.deepEqual(U.stampLine('x', LIGHT, null), { n: 0, exact: false, light: null, plain: null, folds: null });
  assert.equal(U.stampLine([], LIGHT, 7).exact, true);
});
