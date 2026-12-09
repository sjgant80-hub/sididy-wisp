// ripple-stamp.mjs — every ripple leaves one exact fold stamp in LIGHT, in the same stamp file the night's builder uses.
// The ripple's records (repo, bloom) become folds, the folds travel through LIGHT and must come back exact, and one line
// (by 'ripple') is appended. Glue with its stores injected: { light: { pack, unpack }, append(file, lines) -> { ok } }.
// Konomi architecture and the fold algebra: Thomas Frumkin.
import { foldsOfRipple, stampLine } from './unison.mjs';

/** stampRipple({ change, records, light, append, file, at }) -> { ok, exact, n } | { ok:false, why } */
export function stampRipple(o) {
  const a = o !== null && typeof o === 'object' ? o : {};
  if (typeof a.append !== 'function' || typeof a.file !== 'string' || a.file === '') return { ok: false, why: 'no stamp file' };
  const folds = foldsOfRipple(a.change, a.records);
  if (folds.length === 0) return { ok: false, why: 'no folds to stamp' };
  const line = stampLine(folds, a.light, { id: 'ripple:' + String(a.change).replace(/[^A-Za-z0-9._:\/-]/g, '-').slice(0, 150), by: 'ripple', at: typeof a.at === 'string' ? a.at : new Date().toISOString() });
  const w = a.append(a.file, [line]);
  return w && w.ok === true ? { ok: true, exact: line.exact, n: line.n } : { ok: false, why: 'the stamp could not be written' };
}
