# 04 | Delivery gates and acceptance tests

## Milestone sequence
M0 environment and compatibility spike (01): inventory, real Max/Live proof, report. No production feature commitment before pass.
M1 mapping prototype: UI XY, two sources, four destinations, pass-through, stable persistence and release. Test stock rack and Serum reference. Deliver editable patch and screenshot.
M2 relationship engine: editable matrix, curves, depths, aux, clipping, glide, Balance/Blend preset. Validate 16 routes and automation. User listens and approves response.
M3 harmonic engine: deterministic transpose, scale lock, weighted randomness, channel pitch bend, ledger/panic; instrument compatibility and audible glide. MPE deferred unless separate pass.
M4 Guard and integrated performance: stock protection rack, measured levels, bounded feedback rules, user tests low monitoring levels. Confirm UI state accurately reflects protection.
M5 package: frozen .amxd, .adg protection rack if verified, source, preset(s), test session, manifest and known limitations. Claude integration only after approval. No publishing.

## Acceptance matrix
| Test | Expected evidence |
|---|---|
| Curve endpoints and midpoint | Unit tests e.g. square(0.5)=0.25, bipolar centre=0 |
| Aux depth | 0.6*0.5=0.3 at full Link; Link=0 retains primary depth |
| Balance | endpoints B1=1/B2=0 and reverse; linear amplitude sum=1; equal-power squared sum=1 |
| Correlated sources | measure centre gain; no assumption of constant loudness |
| Input validation | NaN, infinity, malformed preset, out-of-range values safely rejected |
| Duplicate routes | one final writer, summed/clamped contributions |
| Trigger/order | aux edit recalculates even stationary XY |
| Timing | 48k/50Hz=960 samples; verify actual update jitter and ramps |
| Glide | measure step response; if one-pole 63.2% at tau, ~95% at 3*tau |
| Mapping | stock macro and exposed Serum parameters, range and units observed |
| Remap/delete/reload | no stale writes, ambiguous binding inactive, automation ownership released |
| UI | actual Live device view, mouse drag/release, resize, external automation, no runaway redraw |
| Pitch candidate | all scale-locked emitted targets in scale and MIDI range; seeded reproducibility |
| Note ledger | note-off matches transformed pitch/channel; collisions, repeated note, velocity-zero, sustain, panic, transport stop |
| Bend | centred neutral and correct positive/negative range on actual instrument; no stuck bend on exit |
| MPE | optional verified per-note independence and expression; otherwise explicitly unsupported |
| Guard | silence and quiet tone, correlated mix, bounded bursts; no nonfinite output; measure peak/true peak and gain reduction |
| Runtime | test at 44.1/48 kHz and 128/256/512 buffer where hardware permits; document baseline CPU and incremental load, no audible dropouts during 5-min controlled stress |
| Persistence | reload fresh set and preset; no restored active notes; correct routes and state |
| Distribution | frozen device loads on declared target without dev-only paths or missing files |

Proposed performance budgets: UI up to 60 fps, control delivery max ~60 Hz per active route (unless measured need), MIDI events not throttled like UI, audio at host sample rate. Compare against baseline on same session; avoid arbitrary absolute CPU targets until inventory. Report actual measurements, test date, host/version, buffer and sample rate, pass/fail, reproduction steps. Automated test claims must identify what was run; no simulated pass reports. Run low-level audio tests offline or quiet monitoring first. No forced feedback tests or unsafe sound levels.

## Agent return format
- Environment manifest and compatibility decisions.
- Files changed and paths, Git diff/commit (if authorized), exact commands and outcomes.
- Evidence per gate (logs, screenshots, measurement, test fixture).
- Known blockers, assumptions, unresolved user decisions.
- Instructions to reproduce, rollback and reopen prior working version.
- User-facing demo notes. Do not silently substitute technologies or integrate into Claude-managed main branch.
