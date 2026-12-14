# AGENTS.md: FIELD (xy-testing)

Parent: `../../AGENTS.md` (DEV). Spec: `docs/spec/00_README_oai.md`. Claude is the sole integrator.

## Field lab (the Max sandbox)
- Run: `npm run lab`, then open http://127.0.0.1:5177. Node built-ins only, no installs. Bound to 127.0.0.1.
- Shared state: `sessions/lab-state.json` is the patch, notes and collection. The open Lab reloads when it changes on disk, so agents may edit it directly. Keep it valid: `validState` in `tools/lab/library.mjs`.
- Read `sessions/lab-context.md` for a plain summary (nodes, cables as messages, check results, notes). The server rewrites it on every save.
- To answer Paddy in the Lab, append `{"kind": "Claude", "text": "..."}` to `notes`. Don't delete his notes.
- `sessions/` is git-ignored (personal workspace). `sessions/max-log.jsonl` holds OSC from Max (not `/xy/out`), capped at 1 MB.
- Library (objects, Max/Script/Message mapping, recipes): `tools/lab/library.mjs`. One source for the Lab, the generator and the tests.
- Cable rules (good / maybe / bad, reasons, fixes, suggested next boxes, typical ranges): `tools/lab/rules.mjs`. The checker uses the same rules, so Build and the canvas agree.

## Build and check
- `npm test` runs the pure core, generator, checker, OSC and v8 adapter tests.
- `npm run build` writes `patches/generated/<title>.maxpat` from the Lab state. It won't write when the check finds errors (`--force` overrides). `npm run build:bridge` writes `field-lab-bridge.maxpat`.
- Generated patches are reproducible. Change the library or the state, not the .maxpat by hand (spec 01).
- OSC: Lab to Max on udp 7400 (`/xy x y`), Max to Lab on udp 7401 (`/xy/out`, anything else is logged). Override with `LAB_TO_MAX` and `LAB_FROM_MAX`.

## Rules
- Nothing here runs Ableton or Max headlessly. Loading a patch in Max or Live is Paddy's step.
- The library's signatures are reference, not proof. Check installed Max help before relying on one.
- Installing packages: ask first. The Lab is deliberately dependency-free.
- Commit inside this repo. Ask before pushing.
- Phone companion: `tools/companion/` (page, CSS, JS) built by `npm run companion` into `dist/field-companion.html`, published as the private artifact f8bc0799-11aa-4d2c-88e9-0c611dd59e2d. Never edit the dist file by hand: change the source or the Lab modules, rebuild, republish.
- One shared canvas: `npm run companion` also writes the desktop Lab page `tools/lab/index.html` from the same source (plus `tools/companion/labBridge.js` and `tools/companion/lab/`). Never edit `tools/lab/index.html` by hand. The previous Lab stays at `tools/lab/classic.html` + `lab.mjs`.
- Range maths (Math tab rules, tracing a value along wires): `tools/lab/ranges.mjs`, tested in `tests/ranges.test.mjs`.
- Before republishing the artifact, check its live version (get_artifact). If it is newer than your last publish, someone changed it from a claude.ai chat: read it, bring those changes into `tools/companion/`, then rebuild.
