// ════════════════════════════════════════════════════════════════
// The acceptance gate — does the wisp DANCE, or does it sit? Three proofs, one run:
//   1. LIVENESS  — the fold trajectory classified by `attractor`: wisp→ATTRACTOR (spiral), naive→FLATLINE
//                  (a stuck rig), unbounded→ESCAPED (runaway). Same liveness organ that judges si-didy-loop.
//   2. COVERAGE  — the wisp dances ACROSS the array (visits most rigs), it isn't pinned to one.
//   3. STORED-NOWHERE — the invariant: max active edge = 1 (a wisp, never a cloud), and the array rests empty.
//                       Persistence is in fall-remember, never in the rigs.
// Run:  node examples/wisp-dance.mjs   (requires the sibling ../../attractor repo)
// ════════════════════════════════════════════════════════════════

import { Wisp } from '../sididy-wisp.mjs';
import { classify, CLASS } from '../../attractor/attractor.mjs';

const CYCLES = 200, RIGS = 12;
const expect = { naive: CLASS.FLATLINE, unbounded: CLASS.ESCAPED, wisp: CLASS.ATTRACTOR };

console.log(`sididy-wisp · DANCE GATE  (${CYCLES} cycles across ${RIGS} rigs, judged by attractor)\n`);

let live = true, wispRep = null;
for (const strategy of ['naive', 'unbounded', 'wisp']) {
  const w = new Wisp({ rigs: RIGS, strategy });
  const r = w.run(CYCLES);
  const verdict = classify(r.forgeSeries);
  const ok = verdict.class === expect[strategy];
  live = live && ok;
  if (strategy === 'wisp') wispRep = r;
  const label = strategy === 'wisp' ? 'wisp (golden succession)' : strategy === 'naive' ? 'naive (never moves)' : 'unbounded (no κ-gate)';
  console.log(`  ${ok ? '✓' : '✗'} ${label.padEnd(24)} → ${verdict.class.toUpperCase().padEnd(10)} ` +
    `coverage ${r.coverage}/${r.N} · stored ${String(r.stored).padStart(3)} · maxEdge ${r.maxActiveEdge}`);
}

const covered = wispRep.coverage >= 9;                     // the spec's bar: dances across ≥ 9/12
const storedNowhere = wispRep.maxActiveEdge === 1 && wispRep.restingActive === 0;
console.log('');
console.log(`  wisp coverage:        ${wispRep.coverage}/${wispRep.N} rigs danced  ${covered ? '✓' : '✗ (pinned — not dancing)'}`);
console.log(`  stored-nowhere:       max active edge ${wispRep.maxActiveEdge} (=1 ⇒ a wisp), array rests empty ${wispRep.restingActive === 0}  ${storedNowhere ? '✓' : '✗'}`);
console.log(`  trail vs live edge:   trailed ${wispRep.trailLen} steps, alive at exactly 1 at a time`);
console.log('');
console.log(live && covered && storedNowhere
  ? '✓ PASS — the wisp dances: ATTRACTOR trajectory (spiral, not a stuck rig), across the array by golden\n' +
    '  succession, present at exactly one live edge and stored nowhere in the substrate. The moving fold-\n' +
    '  frontier is real — trail everywhere it danced, alive only at the edge, persistence in the dodeca-store.'
  : '✗ the wisp did not dance cleanly (liveness / coverage / stored-nowhere) — fix before wiring real rigs.');
