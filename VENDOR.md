# Vendored, byte for byte

| file | from | commit |
|---|---|---|
| vendor/the-wisp/wisp.mjs | sjgant80-hub/the-wisp kernel/wisp.mjs | c3b386c |
| vendor/the-wisp/attractor.mjs | sjgant80-hub/the-wisp kernel/attractor.mjs | c3b386c |
| vendor/geometric-computer/fold.mjs | sjgant80-hub/geometric-computer kernel/fold.mjs | e5b356e |
| vendor/konomigami-lib/index.mjs | sjgant80-hub/konomigami-lib index.mjs (the fold algebra, Thomas Frumkin's substrate spec) | 63be85a |

Not edited here. Their own gates live in their own repos.

## The chain (unison.mjs)

`ripple-stamp.mjs` makes every ripple leave one exact fold stamp in LIGHT, in the stamp file the night builder also writes.

`unison.mjs` ties three organs by one exact round trip: konomigami-lib's fold algebra, geometric-computer's primorial fold codec, and a LIGHT vault (konomi-tongue/light, injected, pinned in CI). Konomi architecture and the fold algebra: Thomas Frumkin. `unison.claims.json` holds the claims sealed before the run (seal hashes by the cosmology law).
