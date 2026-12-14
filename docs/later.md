# Later: desktop Field lab updates

Logged 14 Dec 2026. Parked by Paddy: do these in the desktop Lab (`tools/lab/`) when he says go. The phone companion already has them.

## 1. Devices in the Lab (about 20 min)
- Add a device picker beside Add: Filter, Step sequencer, LFO, ADSR, Oscillator, Utility (`devices` in `library.mjs`).
- Two ways in: as one device box (tap to unpack) or unpacked into its patch. Undo reverses either.
- Faces for `scope~` (draws the wave it is fed: sine, saw, square, triangle, ramp, envelope; follows `selector~`) and `multislider` (step bars).
- Port from `tools/companion/companion.js`: `ICON`, `waveD`, `waveInto`, `placeDevice`, `openDevice`.

## 2. Math tab in the Lab (about 30 min)
- Same as the companion's Math tab: one representative 0 to 100 slider with buffer, hold range, curve, output range, steps, cap and smoothing drawn on it in their colours, the bent transfer line and the smoothing ramp.
- Builds the Max chain (`zmap`, `expr`, `scale`, `clip`, `pack`, `line~`) and adds it to the patch.
- Move the shared maths (`mapX`, `zones`, `chain`) into `tools/lab/ranges.mjs` so the Lab, the companion and the checker use one copy; test it.

## 3. Ranges on wires (about 30 min)
- From any box or wire, trace the chain upstream and draw it as stacked, aligned number lines with a probe (mock shown in chat 14 Dec).
- Hatched where a clip cuts off, crossing lines for flipped ranges, steps for whole-number boxes, the inlet's useful range as a green band.

## 4. Two-finger view and selection box in the Lab (about 15 min)
- Same touch rules as the companion: one finger selects and drags, two fingers move and zoom, edge push while dragging. Mouse: empty drag draws the selection box, wheel or Space to move.

## 5. Interface frame in the Lab (about 30 min)
- Patching | Interface switch, Live device or Max window frame, drag controls, + v8ui / + jsui placeholders. `toMaxpat` already writes `presentation_rect`, `openinpresentation` and `devicewidth` from `state.face` and `n.p`, so this is UI only.

## 6. Sound in the Lab (about 15 min)
- Reuse `tools/companion/audio.js` (Web Audio) in the Lab's Play mode; move it to `tools/lab/` so both share one copy.


## Proposed for the companion (waiting for a go)

Raised by Paddy in an artifact comment, 14 Dec 2026. Plan sent in the thread; my pick was both, `pictslider` first.

- **`pictslider` (about 20 min):** Max's stock XY control. Two outlets (x, y), one knob. Drawn in Patching and in the Interface frame, moves in Play, exports to Max.
- **Script console (about 45 to 60 min):** a Console tab with a Max / DSP / C++ / HTML switch. Colour per language, faded hints for the usual next word or line, gentle fixes (missing spaces, `;`, brackets, unknown Max objects), a starter list of common lines, and a green tick meaning "should work". Nothing runs. Paddy has a similar tool elsewhere; match its feel if he points to it.
