# 01 | Workflow and setup

## Gate 0 — inventory before installation
Target: user's Apple Silicon Mac and installed Ableton Live. Record actual macOS, CPU architecture, Live edition/version/build, bundled Max version, standalone Max version/licence if present, Max for Live entitlement, Serum 2 FX format/version and native architecture, audio sample rate/buffer, Max search paths and writable workspace. Use Live preferences and About dialogs; distinguish bundled Max from standalone Max. Do not upgrade Live, change preferences, install SDKs or modify the vault without approval. No assumption that Live 12 or Max 9 is installed.

Local read-only terminal checks (run in approved workspace):
```sh
sw_vers
uname -m
xcode-select -p 2>/dev/null || true
command -v git node npm python3 cmake
node --version 2>/dev/null || true
python3 --version 2>/dev/null || true
ls /Applications | grep -Ei 'Ableton|Max|Xcode'
```
Record missing commands; install only Git and one supported external test runtime if genuinely needed. Xcode/CMake are optional until native external gate. Prefer bundled Max for host testing; verify v8/v8ui availability with a scratch patch. If unavailable, assess legacy js/jsui compatibility or seek approval to use compatible Max; no silent substitution. Use official downloads and verify licences. Do not copy proprietary stock device source into repository.

## Gate 1 — workspace and ownership
Use an approved isolated repo, e.g. `~/Navigation/codex-out/FIELD` for independent outputs only, unless Claude supplies a governed project location. Never assume this path exists. Claude alone integrates; Codex creates a branch/worktree and returns diff, source, test evidence, and unresolved issues. Do not overwrite originals or publish. Confirm Git status first. Keep personal paths and licences out of Git. Track source and schema, test fixtures and build manifests; ignore caches, local logs containing private info, node_modules and transient rendered audio. Store release .amxd separately from editable source. Pin tool versions/SDK commits in environment manifest.

Proposed tree:
```
FIELD/
  README.md
  docs/                 # approved specification and decisions
  src/core/             # pure JS curves, matrix, harmony
  src/max/              # v8 adapters, v8ui, binding, MIDI adapters
  patches/templates/    # host-created baseline MIDI/audio wrappers
  patches/generated/    # reproducible .maxpat modules
  dsp/                  # MSP/Gen source only if needed
  tools/                # build and structural validators
  tests/                # pure JS and fixtures
  presets/              # schema-versioned JSON
  sessions/             # minimal Live test set (no copyrighted media)
  dist/                 # frozen release devices, manifest
```
Use one source of truth for generated patch structure. Never round-trip generated files manually without capturing changes back in source. Derive wrapper from a real Max for Live blank device in the installed Live, not a renamed .maxpat.

## Gate 2 — compatibility spike (first executable milestone)
1. Create blank Max MIDI Effect from Live browser; save local scratch .amxd. Open in Max and inspect console. Preserve MIDI pass-through via stock template. Verify note-on/off and CC. Separately create Max Audio Effect and verify stereo pass-through using plugin~/plugout~ and a quiet test tone.
2. Create v8 script that receives `xy 0.25 0.75` and emits two normalized values; test v8ui mouse down/drag/up and presentation mode. Verify host automation of X/Y via live.* parameters. Record Max console output and UI screenshot.
3. Map a single safe stock rack macro using documented Live API, then two parameters on Serum 2 FX using Configure if necessary. Test mapping range, parameter display, deletion, remap, release, project reload and automation ownership. Test signal ramps with live.remote~; explicitly check host/device quantisation.
4. Verify harmonic path with stock instrument: note transform and correctly paired note-off; centered pitch bend and receiver range. Test MPE separately, only if needed, with supported device and Live MPE routing enabled. Confirm bend encoding in installed Max objects and actual receiver response.
5. Test stock Utility/Compressor/Limiter after a simple effect rack. Verify gain staging at low monitor levels. Do not induce uncontrolled feedback. Confirm silence, clean pass-through, bounded test bursts.
6. Record results in `environment.md` and `spike-results.md`: versions, observed behavior, screenshots/logs, pass/fail, risks. Stop and report any incompatible capability before feature build. Return minimal editable patch and scratch device, not a release claim.

## Daily development loop
Edit pure logic in text -> unit tests -> generate patch modules -> structural validation -> load in Max -> edit/save wrapper in Live -> host integration and listening -> review with user -> Claude integration. Keep UI/DSP independent. Never assume a CLI can run Ableton headlessly or save a valid .amxd; use actual runtime, with user-assisted GUI where local agent lacks access. Freeze distribution copies using Max, reopen in a fresh Live set with source search paths absent, test dependencies. Deliver editable source plus frozen version, version manifest and change notes.
