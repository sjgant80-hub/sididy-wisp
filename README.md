# sididy-wisp

si-didy as a wisp — the live fold-frontier migrating across a rig-array by golden succession: present at one edge, stored nowhere, persistence in the dodeca-store.

## What it is

sididy-wisp is a deterministic, zero-dependency estate tool. si-didy as a wisp — the live fold-frontier migrating across a rig-array by golden succession: present at one edge, stored nowhere, persistence in the dodeca-store. It never throws on hostile input and
produces the same result on every machine.

## API

- `Wisp`
- `default`
- `foldAt`
- `minimalMemory`
- `verify`

## Verify

```bash
npm test
```

Every source line is guarded by a test (mutation-checked with witness). Structure and behaviour are gated by
konomify before this build joins the mesh.

## The ripple: one change carried across many repos

`ripple.mjs` is the wisp with real repos as its rigs. A ripple carries one small change (a shim: a thin layer,
nothing rebuilt) to every repo it applies to, one repo at a time:

1. **Light** the repo: a fresh clone, and the estate's preflight plan for an in-place update.
2. **Fold** the change in.
3. **Gate it at the seam**: the repo's own tests (and its own page-build check, where it has one) run on the edited
   tree. A repo that fails is **held** and named, and never pushed. The walk goes on.
4. **Land** it: commit only the changed files, push.
5. **Verify** it on GitHub itself, with kar-wisp's checker.
6. **Remember** what landed, in fall-remember, and **leave**: the wisp keeps nothing in the repo it lit.

The order is the-wisp's golden succession, and the walk's liveness is the-wisp's attractor check. Each repo's state is
one integer: the seven rings a fold can light there (readme, notice, llms, page, gate, landed, verified), folded by the
geometric computer's codec into a divisor of 510510.

```bash
node --test ripple.test.mjs
node ripple-run.mjs --plan plan.json --change change.mjs [--dry] [--ledger out.jsonl]
```

`ripple.mjs` is pure and gated (witness, every mutant killed, nothing excused, re-run in CI). `ripple-run.mjs` does the
side effects; `--dry` stops before any commit. The vendored kernels are listed in `VENDOR.md`.

Powered by the Konomi architecture, created by Thomas Frumkin.

## License

MIT © 2026 sjgant80-hub
