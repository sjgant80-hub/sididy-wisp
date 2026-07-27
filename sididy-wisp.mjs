// ════════════════════════════════════════════════════════════════
// sididy-wisp · the moving fold-frontier — si-didy as a wisp across a rig-array.
//
// A wisp is present at its LIVE EDGE and nowhere else. This is si-didy's computation as a migrating frontier:
// it lights ONE rig (the fold happens there), carries the folded state forward, records the trail, then
// moves to the next rig by golden succession — and LEAVES the rig it lit. It is never in two places, never
// accumulates in the substrate (max active edge = 1, always), and after each step the rig it lit goes dark.
// Nothing persists in the rig-array; persistence lives in the REMEMBER organ (fall-remember, injectable).
//
// So the seam resolves honestly: NOT intelligence stored in a rig (that's a dead file), NOT a self teleporting
// down the wire (the ghost fantasy) — the wisp IS the moving present-tense of the fold. It's si-didy-loop
// given a spatial substrate: same golden succession, same κ-gate, same attractor-band liveness — plus the
// rig-array position, the trail, and the stored-nowhere invariant.
//
// SIM substrate (a digital rig-array). The real analog rig-array (memristor/in-memory physics computing the
// fold) is frontier HARDWARE with real cost — build order step 5, not this. Self-contained, zero-dep,
// deterministic. Inject fall-remember for the real memory organ.
// ════════════════════════════════════════════════════════════════

export const KAPPA = (Math.sqrt(5) - 1) / 2;             // 1/φ — the κ-gate threshold
export const GOLDEN = 2.399963229728653;                 // golden angle (radians)
const TAU = 2 * Math.PI;
const SPINE = [2, 3, 5, 7, 11, 13, 17];
const wrap = (x) => ((x % TAU) + TAU) % TAU;

export const minimalMemory = () => { const items = []; return { store(m) { items.push(m); return m; }, get size() { return items.length; }, items }; };

// LIGHT+FOLD at a rig: the current folds (a candidate fold-signature). The rig phase-shifts the fold — each
// rig's "physics" differs — so the same carried state folds differently at different rigs. Pure (sandboxed).
export function foldAt(state, rig, N) {
  const gen = Math.max(1, Math.round(2 + state.complexity));
  const res = 3 + Math.round(3 * (1 + Math.cos(state.theta + rig * TAU / N)));
  return { seed: 'fold-0', spine: SPINE, folds: [{ axis: 2, angleK: 0, depth: gen }, { axis: 17, angleK: 0, depth: res }] };
}

// VERIFY: the κ-gate — a fold-state resolves at least κ of what it generates, else it's a runaway.
export function verify(cand) {
  let forge = 0, resolve = 0;
  for (const f of cand.folds) { forge += f.depth; if (f.axis === 17) resolve += f.depth; }
  return { valid: forge > 0 && resolve >= KAPPA * forge, forge, resolve };
}

// the rig-array — transient substrate. `active` is the live edge; the invariant is |active| ≤ 1 (a wisp,
// not a cloud). Nothing is stored here.
class RigArray {
  constructor(n) { this.n = n; this.active = new Set(); }
  light(i) { this.active.clear(); this.active.add(i); }
  leave(i) { this.active.delete(i); }
}

export class Wisp {
  constructor({ rigs = 12, strategy = 'wisp', memory } = {}) {
    this.array = new RigArray(rigs); this.N = rigs;
    this.strategy = strategy;
    this.mem = memory || minimalMemory();                 // REMEMBER organ (persistence lives HERE, not in rigs)
    this.state = { theta: 0.5, complexity: 3 };
    this.at = this._rigOf(this.state.theta);
    this.trail = []; this.recent = []; this.lastRejected = false; this.newestC = 3;
    this.cycle = 0; this.stored = 0; this.rejected = 0;
    this.forgeSeries = []; this.maxActive = 0;
  }
  _rigOf(theta) { return Math.floor(wrap(theta) / TAU * this.N) % this.N; }

  step() {
    this.array.light(this.at);                            // LIGHT — the frontier is here, current flows
    this.maxActive = Math.max(this.maxActive, this.array.active.size);
    const cand = foldAt(this.state, this.at, this.N);     // FOLD — the fold happens at this rig (BUILD)
    const v = verify(cand);                               // VERIFY — κ-gate
    this.forgeSeries.push(v.forge);
    if (v.valid) { this.mem.store({ text: `fold@rig${this.at} θ${this.state.theta.toFixed(2)}`, sig: cand }); this.stored++; this.newestC = this.state.complexity; this.lastRejected = false; }
    else { this.rejected++; this.lastRejected = true; }
    this.trail.push(this.at);                             // TRAIL — record where it danced
    this.recent.push(this.at); if (this.recent.length > 8) this.recent.shift();
    this.state = this._evolve();                          // the carried fold-state advances (the spiral)
    this.array.leave(this.at);                            // LEAVE — the wisp MOVED; nothing stored in the rig
    this.at = this._next();                               // SUCCESSION — golden step to the next rig
    this.cycle++;
    return { cycle: this.cycle, at: this.at, activeEdge: this.array.active.size, stored: this.stored };
  }

  _evolve() {
    if (this.strategy === 'naive') return { theta: this.state.theta, complexity: this.state.complexity };            // stuck
    if (this.strategy === 'unbounded') return { theta: this.state.theta + GOLDEN, complexity: this.state.complexity + 1.5 }; // runaway
    let complexity = this.newestC + (this.lastRejected ? -1 : 0.5);        // failure-forward + succession
    return { theta: this.state.theta + GOLDEN, complexity: Math.max(1, Math.min(complexity, 12)) };
  }
  _next() {
    if (this.strategy === 'naive') return this.at;                         // dead orbit — never moves
    let next = this._rigOf(this.state.theta);                              // golden phase → rig (aperiodic dance)
    let g = 0; while (this.recent.includes(next) && g++ < this.N) next = (next + 1) % this.N; // stall guard: don't retread
    return next;
  }

  run(cycles) { for (let i = 0; i < cycles; i++) this.step(); return this.report(); }
  report() {
    return {
      cycles: this.cycle, stored: this.stored, rejected: this.rejected,
      coverage: new Set(this.trail).size, N: this.N, trailLen: this.trail.length,
      maxActiveEdge: this.maxActive, restingActive: this.array.active.size,   // stored-nowhere invariant
      forgeSeries: this.forgeSeries.slice(),
    };
  }
}

export default Wisp;
