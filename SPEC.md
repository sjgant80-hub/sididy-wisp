# sididy-wisp — specification

## Purpose

si-didy as a wisp — the live fold-frontier migrating across a rig-array by golden succession: present at one edge, stored nowhere, persistence in the dodeca-store.

## Contract

- **Wisp** — part of the sididy-wisp public surface; deterministic, total (never throws).
- **default** — part of the sididy-wisp public surface; deterministic, total (never throws).
- **foldAt** — part of the sididy-wisp public surface; deterministic, total (never throws).
- **minimalMemory** — part of the sididy-wisp public surface; deterministic, total (never throws).
- **verify** — part of the sididy-wisp public surface; deterministic, total (never throws).

## Guarantees

- **Deterministic** — the same input yields the same output on any machine, any run.
- **Total** — hostile or malformed input returns a defined value, never an exception.
- **Zero-dependency** — no third-party runtime code inside the trust boundary.

## Verification

The suite exercises the public surface directly and is mutation-checked: a change to any guarded line makes a
test fail. konomify admits sididy-wisp only when both the structure rubric (acg-assessor) and the behaviour gate
(witness) pass.
