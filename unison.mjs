// unison.mjs — the chain: konomigami's fold algebra -> the geometric computer's primorial fold -> LIGHT.
//
// Three organs that each worked alone, tied by one exact round trip. A state of the seven rings is a vector
// (konomigami-lib, the fold algebra), the same state is one squarefree integer (geometric-computer's fold
// codec, a divisor of 510510), and a set of those integers travels as one LIGHT vault (konomi-tongue/light)
// and comes back byte for byte. Nothing here is new maths: this module only refuses to let the three
// disagree. Konomi architecture and the fold algebra: Thomas Frumkin. LIGHT: Konomi architecture, Thomas Frumkin.
//
// Pure and total: no I/O, never throws. LIGHT is injected as { pack, unpack } (the vault kernel's own shape),
// so this file carries no copy of it.
import { RINGS, foldSubset, unfoldSubset, isBloom } from './vendor/geometric-computer/fold.mjs';
import { bloomVector, foldNumber, numberToSequence, sequenceToNumber } from './vendor/konomigami-lib/index.mjs';

const te = new TextEncoder(), td = new TextDecoder('utf-8', { fatal: true });
const ID = /^[A-Za-z0-9._:\/-]{1,200}$/;

const isObj = (x) => typeof x === 'object' && x !== null;
const call = (f, ...a) => { try { return f(...a); } catch { return null; } };   // LIGHT is outside this file: a throw there is a refusal here

/** stateOf(n) -> { bloom, rings, vec, seq } for a bloom (a squarefree divisor of 510510), else null */
export function stateOf(n) {
  if (!Number.isSafeInteger(n) || !isBloom(n)) return null;   // the codec rounds and coerces; a state is an exact integer
  return { bloom: n, rings: unfoldSubset(n), vec: bloomVector(n), seq: numberToSequence(n) };
}

/** agree(n) -> true only if the three organs say the same thing about n: the algebra's vector is the lit-ring
 *  indicator the fold codec reads, and the codec, the vector and the glyph sequence all fold back to n */
export function agree(n) {
  const s = stateOf(n);
  if (s === null) return false;
  const lit = RINGS.map((p) => (s.rings.includes(p) ? 1 : 0));
  const checks = [s.vec.every((x, i) => x === lit[i]), foldNumber(s.vec) === n, foldSubset(s.rings) === n, sequenceToNumber(s.seq) === n];
  return checks.every(Boolean);
}

/** bloomOf(bits) -> the bloom of seven ring bits (ring i lit when bits[i] is truthy), through the algebra
 *  and checked against the fold codec; null if bits is not seven long */
export function bloomOf(bits) {
  if (!Array.isArray(bits) || bits.length !== RINGS.length) return null;
  const n = foldNumber(bits.map((b) => (b ? 1 : 0)));
  return agree(n) ? n : null;
}

const okRecord = (r) => isObj(r) && typeof r.id === 'string' && ID.test(r.id) && agree(r.bloom);

/** encodeFolds(records) -> bytes of "id<TAB>bloom" lines, or null; a record is { id, bloom } with a bloom */
export function encodeFolds(records) {
  if (!Array.isArray(records) || !records.every(okRecord)) return null;
  return te.encode(records.map((r) => r.id + '\t' + r.bloom).join('\n'));
}

/** decodeFolds(bytes) -> the records, or null if any line is not an id and a bloom the three organs agree on */
export function decodeFolds(bytes) {
  if (!(bytes instanceof Uint8Array)) return null;
  const text = call((b) => td.decode(b), bytes);
  if (text === null) return null;
  if (text === '') return [];
  const out = text.split('\n').map((line) => {
    const m = /^([^\t]+)\t(\d+)$/.exec(line);
    return m ? { id: m[1], bloom: Number(m[2]) } : null;
  });
  return out.every(okRecord) ? out : null;
}

/** carry(records, light) -> { ok, records, lightBytes, plainBytes } | { ok:false, why }
 *  records -> LIGHT vault -> records, and the records that come back must equal the ones that went in */
export function carry(records, light) {
  if (!isObj(light) || typeof light.pack !== 'function' || typeof light.unpack !== 'function') return { ok: false, why: 'no LIGHT given' };
  const bytes = encodeFolds(records);
  if (bytes === null) return { ok: false, why: 'a record is not an id with a bloom all three organs agree on' };
  const v = call(light.pack, [{ path: 'folds', bytes }], {});
  if (!isObj(v) || v.ok !== true || !(v.bytes instanceof Uint8Array)) return { ok: false, why: 'LIGHT would not pack it' };
  const u = call(light.unpack, v.bytes, () => null);
  if (!isObj(u) || u.ok !== true || !Array.isArray(u.entries)) return { ok: false, why: 'LIGHT would not unpack it' };
  if (u.entries.length !== 1 || !isObj(u.entries[0]) || u.entries[0].path !== 'folds') return { ok: false, why: 'LIGHT gave back the wrong entries' };
  const back = decodeFolds(u.entries[0].bytes);
  if (back === null) return { ok: false, why: 'what LIGHT gave back is not a set of folds' };
  const same = back.length === records.length && back.every((r, i) => r.id === records[i].id && r.bloom === records[i].bloom);
  return same ? { ok: true, records: back, lightBytes: v.bytes.length, plainBytes: bytes.length } : { ok: false, why: 'the records did not come back the same' };
}

/** foldsOfRipple(change, records) -> [{ id, bloom }] for a ripple's records ({ repo, bloom }): the id is
 *  "<change>:<repo>" with anything an id cannot hold turned into '-'; records without an agreed bloom are left out */
export function foldsOfRipple(change, records) {
  const safe = (x) => String(x).replace(/[^A-Za-z0-9._:\/-]/g, '-');
  return (Array.isArray(records) ? records : []).filter((r) => isObj(r) && agree(r.bloom))
    .map((r) => ({ id: safe(safe(change) + ':' + r.repo).slice(0, 200), bloom: r.bloom }));
}

/** stampLine(folds, light, meta) -> the line to keep: meta, how many folds, whether they came back exact through
 *  LIGHT, the byte sizes, and the folds themselves as [id, bloom] pairs (null when they did not come back exact) */
export function stampLine(folds, light, meta) {
  const c = carry(folds, light);
  return { ...(isObj(meta) ? meta : {}), n: Array.isArray(folds) ? folds.length : 0, exact: c.ok, light: c.ok ? c.lightBytes : null,
    plain: c.ok ? c.plainBytes : null, folds: c.ok ? c.records.map((r) => [r.id, r.bloom]) : null };
}

export default { stateOf, agree, bloomOf, encodeFolds, decodeFolds, carry, foldsOfRipple, stampLine };
