import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { stampRipple } from './ripple-stamp.mjs';

const LIGHT = await import(pathToFileURL(resolve(process.env.LIGHT_DIR || '../konomi-tongue/light', 'vault.mjs')).href);
const recs = [{ repo: 'a', bloom: 6 }, { repo: 'b', bloom: 510510 }];
const sink = () => { const s = { calls: [], append(f, l) { s.calls.push([f, l]); return { ok: true }; } }; return s; };

test('a ripple leaves one exact stamp, by ripple, in the file it is given', () => {
  const s = sink();
  const r = stampRipple({ change: 'dsi credit', records: recs, light: LIGHT, append: s.append, file: 'f.lines', at: '2026-12-09T00:00:00.000Z' });
  assert.deepEqual(r, { ok: true, exact: true, n: 2 });
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0][0], 'f.lines');
  const line = s.calls[0][1][0];
  assert.equal(s.calls[0][1].length, 1);
  assert.deepEqual([line.id, line.by, line.at, line.n, line.exact], ['ripple:dsi-credit', 'ripple', '2026-12-09T00:00:00.000Z', 2, true]);
  assert.deepEqual(line.folds, [['dsi-credit:a', 6], ['dsi-credit:b', 510510]]);
});

test('a lying LIGHT is written down as not exact; nothing to stamp, no file, a failing write are refused', () => {
  const s = sink();
  const liar = { pack: LIGHT.pack, unpack: (v, d) => { const u = LIGHT.unpack(v, d); u.entries[0].bytes = new TextEncoder().encode('x\t6'); return u; } };
  assert.deepEqual(stampRipple({ change: 'c', records: recs, light: liar, append: s.append, file: 'f' }), { ok: true, exact: false, n: 2 });
  assert.equal(stampRipple({ change: 'c', records: [], light: LIGHT, append: s.append, file: 'f' }).why, 'no folds to stamp');
  assert.equal(stampRipple({ change: 'c', records: [{ repo: 'a', bloom: 4 }], light: LIGHT, append: s.append, file: 'f' }).why, 'no folds to stamp');
  assert.equal(stampRipple({ change: 'c', records: recs, light: LIGHT, append: s.append, file: '' }).why, 'no stamp file');
  assert.equal(stampRipple({ change: 'c', records: recs, light: LIGHT, append: s.append }).why, 'no stamp file');
  assert.equal(stampRipple({ change: 'c', records: recs, light: LIGHT, file: 'f' }).why, 'no stamp file');
  assert.equal(stampRipple({ change: 'c', records: recs, light: LIGHT, append: () => ({ ok: false }), file: 'f' }).why, 'the stamp could not be written');
  assert.equal(stampRipple({ change: 'c', records: recs, light: LIGHT, append: () => null, file: 'f' }).why, 'the stamp could not be written');
  assert.equal(stampRipple({ change: 'c', records: recs, light: LIGHT, append: () => ({ ok: 1 }), file: 'f' }).why, 'the stamp could not be written');
  for (const x of [null, undefined, 3, 'x', []]) assert.equal(stampRipple(x).ok, false);
  const defaultAt = sink(); stampRipple({ change: 'c', records: recs, light: LIGHT, append: defaultAt.append, file: 'f' });
  assert.match(defaultAt.calls[0][1][0].at, /^\d{4}-\d\d-\d\dT/);
  const longAt = sink(); stampRipple({ change: 'c'.repeat(300), records: recs, light: LIGHT, append: longAt.append, file: 'f', at: 5 });
  assert.equal(longAt.calls[0][1][0].id.length, 'ripple:'.length + 150);
  assert.match(longAt.calls[0][1][0].at, /^\d{4}-/, 'a non-string at is replaced by the clock');
});
