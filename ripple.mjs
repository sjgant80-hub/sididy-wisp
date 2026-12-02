// ripple.mjs — the wisp as a RIPPLE: one change carried across many repos, gated at every seam.
//
// sididy-wisp's own cycle, with real repos as the rig-array. At each repo the wisp is present at ONE live
// edge: it LIGHTS the repo, FOLDS the change in (a shim: a thin layer, nothing rebuilt), GATES it at the
// seam (the repo's own tests on the edited tree, and the change really present), REMEMBERS what landed
// (the REMEMBER organ, injected, as in sididy-wisp), LEAVES (nothing is kept in the repo it lit), and
// moves to the next repo by golden succession. A repo whose fold fails its seam is HELD and named, never
// passed as landed, and the walk goes on: one failure never stops the rest (failure feeds forward).
//
// Each repo's state is ONE BLOOM: the seven rings a fold can light there, folded into one integer by the
// geometric computer's codec (a squarefree divisor of 510510). Seven rings, a bounded seven-ring codec:
// lossless, and the honest use of it. The visit order is the-wisp's goldenOrder; the walk's liveness is
// the-wisp's attractor check (a golden walk is alive; a naive sweep orbits).
//
// Pure and total: the side effects (clone, edit, test, push, verify) belong to the injected `fold`.
import { goldenOrder, wispWalk } from './vendor/the-wisp/wisp.mjs';
import { RINGS, foldSubset, unfoldSubset, isBloom } from './vendor/geometric-computer/fold.mjs';

export const KAPPA = (Math.sqrt(5) - 1) / 2;
// the seven rings of a fold at one repo, R0..R6 on the primes 2..17
export const RING = ['readme', 'notice', 'llms', 'page', 'gate', 'landed', 'verified'];
// a fold stands only when these are lit, whatever else applies
export const REQUIRED = ['readme', 'notice', 'gate', 'landed', 'verified'];
const PRIME = Object.fromEntries(RING.map((r, i) => [r, RINGS[i]]));
const names = (xs) => (Array.isArray(xs) ? xs.filter((r) => typeof r === 'string' && RING.includes(r)) : []);

/** bloom(lit) → one integer for a set of lit rings (by name); unknown names are ignored. */
export function bloom(lit) { return foldSubset(names(lit).map((r) => PRIME[r])); }

/** ringsOf(n) → the ring names a bloom lights, in ring order; anything that is not a bloom → []. */
export function ringsOf(n) { return isBloom(n) ? unfoldSubset(n).map((p) => RING[RINGS.indexOf(p)]) : []; }

/** seam(applies, lit) → the gate on the edge: every ring that applies (the required ones always do) must be
 *  lit. { forge: rings that apply, resolve: of those, lit, missing: the unlit ones by name, kappa, valid } */
export function seam(applies, lit) {
  const a = new Set([...names(applies), ...REQUIRED]);
  const l = new Set(names(lit).filter((r) => a.has(r)));
  const missing = RING.filter((r) => a.has(r) && !l.has(r));
  return { forge: a.size, resolve: l.size, missing, kappa: l.size / a.size, valid: missing.length === 0 };
}

/** order(nodes) → the repos in the order the wisp visits them: distinct non-empty names, sorted, then golden succession. */
export function order(nodes) {
  const list = [...new Set(Array.isArray(nodes) ? nodes.filter((s) => typeof s === 'string' && s.length > 0) : [])].sort();
  return goldenOrder(list.length).map((i) => list[i]);
}

// the REMEMBER organ when none is injected: it only keeps what it is given
export const minimalMemory = () => { const items = []; return { store(m) { items.push(m); return m; }, get size() { return items.length; }, items }; };

export class Ripple {
  constructor({ nodes = [], memory = null, change = '' } = {}) {
    this.order = order(nodes);
    this.walk = wispWalk(this.order);
    this.mem = memory && typeof memory.store === 'function' ? memory : minimalMemory();
    this.change = typeof change === 'string' ? change : '';
    this.active = new Set(); this.maxActive = 0;
    this.trail = []; this.records = []; this.landed = []; this.held = [];
  }

  // one repo: LIGHT → FOLD (the injected fold does the edit, the gate, the push and the check) → SEAM → REMEMBER → LEAVE
  async visit(name, fold) {
    this.active.clear(); this.active.add(name);
    this.maxActive = Math.max(this.maxActive, this.active.size);
    let out;
    try { out = typeof fold === 'function' ? await fold(name) : null; } catch (e) { out = { why: 'the fold threw: ' + String(e && e.message ? e.message : e) }; }
    const o = out && typeof out === 'object' ? out : { why: 'the fold returned nothing' };
    const s = seam(o.applies, o.lit);
    const lit = names(o.lit);
    const rec = {
      repo: name, change: this.change, bloom: bloom(lit), applies: bloom([...names(o.applies), ...REQUIRED]),
      valid: s.valid, missing: s.missing, kappa: s.kappa, commit: typeof o.commit === 'string' ? o.commit : null,
      why: typeof o.why === 'string' ? o.why : '',
    };
    if (rec.valid) { this.mem.store({ text: `${this.change} landed at ${name}`, sig: rec }); this.landed.push(name); }
    else this.held.push(name);
    this.records.push(rec); this.trail.push(name);
    this.active.delete(name);
    return rec;
  }

  async run(fold) { for (const name of this.order) await this.visit(name, fold); return this.report(); }

  report() {
    return {
      change: this.change, total: this.order.length, visited: this.trail.length,
      landed: this.landed.slice(), held: this.held.slice(), records: this.records.slice(),
      maxActiveEdge: this.maxActive, restingActive: this.active.size, alive: this.walk.alive,
    };
  }
}

export default Ripple;
