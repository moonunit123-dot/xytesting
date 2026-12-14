# max-package-template

Basic template for Max externals made with the Max C SDK (max-base-sdk), including GitHub Actions for automated CI builds.

_Make sure to run the following to update Git submodules_
```
git submodule update --init --recursive
```

## Creating objects
Objects should each be made inside a directory inside of `/source/projects/` like the example. See the max-sdk repository for examples of how to write Max objects with the C SDK.

## Making DSP objects MC compatible
In `/init/object-mappings.txt`, add a line like:
```
max objectfile mc.<your object>~ mc.wrapper~ <your object>~;
```

## Writing documentation

Make sure for each object you write to make a `docs/<your object>.maxref` (see the example for guidance) and a `help/<your object>.maxhelp` (see the example as well).

## Building with CMake
```
mkdir build
cd build
cmake -G Xcode ..  # or cmake -G "Visual Studio 16 2019" or cmake -G Ninja ..
cmake --build .
```

---

# FIELD (Max for Live XY performance controller)

This repo is the FIELD workspace, built on the Max package template above.

- `docs/spec/`: the FIELD_oai spec package (read `00_README_oai.md` first). `docs/m0/`: environment and compatibility spike results.
- `src/core/` pure JS, `src/max/` v8 adapters, `patches/` templates and generated modules, `tools/`, `tests/`, `presets/`, `sessions/`, `dist/` as per spec 01.
- `third_party/max-sdk` and `third_party/min-api`: Cycling '74 SDKs as pinned submodules (references only, nothing is built in M0).
- `patches/superseded/`: first hand-built M0 prototype, kept as a throwaway. Do not build on it.

Claude is the sole integrator. Clone with `git clone --recurse-submodules`.

## Field lab: Max sandbox shared with Claude Code

```
npm run lab      # http://127.0.0.1:5177
npm test
npm run build    # Lab state -> patches/generated/<title>.maxpat
```

- **Patch:** Max-style boxes on paper. Click an outlet then an inlet to cable. Select a box or cable to see it three ways: the **Max** box, the **Script** (v8) equivalent and the **Message** it sends.
- **Reading the canvas:** solid inlet tab = hot (makes the box send), outlined = cold (only stores), striped = signal. Striped cables carry audio. Nothing selected shows a Start here guide and this key.
- **Editing:** ⌘Z / ⇧⌘Z undo and redo (including Claude's edits), zoom − + and Fit under the canvas. New boxes land where you're looking. Retyping a box's text (e.g. `pak` to `unpack f f f`) changes the object, and its ports follow its arguments.
- **Cable help:** click an outlet and every sensible inlet gets a faded cable (green = makes sense, amber = could work) plus two faded suggested boxes you can click to add. The cable snaps to the nearest inlet and turns green, amber or red with the reason. Pulling a wrong cable (numbers into audio, audio into numbers) adds the converter box for you. Amber or red cables get a marker; the check under the canvas and the cable panel offer one-click fixes (change a scale's range, swap a number box for a flonum, add a converter).
- **Translation panel:** the whole patch as a message trace, as `.maxpat` JSON and as v8 patcher-scripting code.
- **Build .maxpat:** writes and checks a real patch (missing boxes, bad ports, signal into a message inlet).
- **Max link (folded away, for later):** the pad sends `/xy x y` over OSC to udp 7400. Build the "XY from the Lab" recipe, open it in Max (add `src/max` to the search path), and the echo comes back on 7401.
- **Notes with Claude:** stored in `sessions/lab-state.json`. Claude reads and edits that file, and the open Lab updates live.

The first Lab (`../index.html`, dark, browser storage only) is kept as the original handoff.

## Field companion (phone)

A phone-sized sketchbook for the same patches, published as a private Claude artifact: https://claude.ai/artifact/XiTa9kVtHwsuCyU9rVzcoE

- **Touch:** one finger taps, drags boxes and wires, and on empty space draws a selection box (drag one selected box to move them all; Delete removes them). Two fingers move and pinch-zoom the view. Dragging a wire, box or selection near the edge slides the view along. With a mouse: wheel or trackpad to move, Space or middle button to drag the view.
- Drag from an output (bottom tab) to an input (top tab). Wires snap and turn green, amber or red with the reason; a tap on an output shows faded suggestions. Drag a wire off an input to disconnect it (as in Audulus).
- Play locks the patch: tap toggles and buttons, drag sliders, dials and numbers, and watch values move.
- Export copies the Lab file (lab-state.json, opens in the desktop Lab via Import), the .maxpat, the v8 builder script or the message list. Import pastes a Lab file back in.
- Each node also shows its nearest Audulus idea.
- **+** adds common boxes, any object, or a device: Filter, Step sequencer, LFO, ADSR, Oscillator (with a wave viewer) and Utility. A device goes in as one box (tap it to unpack) or straight in as its patch. Devices live in `library.mjs` (`devices`), so the desktop Lab and tests share them; each builds with no errors or warnings.
- Source: `tools/companion/`. `npm run companion` builds `dist/field-companion.html` with the Lab's own `library.mjs`, `rules.mjs` and `patch.mjs` inlined, so exports match the desktop Lab exactly. Republish that file to update the artifact. `dist/` files have extra hard links, so the publish tool refuses them: copy the file first (`cat dist/field-companion.html > <scratch>/index.html`) and publish the copy.
- **Interface (Max presentation mode):** the Patching | Interface switch shows only the controls inside a frame: a Live device (169 px tall, width yours) or a Max window (both sizes yours). Drag them into place; comments and messages can be added from "Not shown"; + v8ui / + jsui add script panels that show as "insert v8ui · panel.js" placeholders. The .maxpat export carries it: `presentation_rect` per control, `openinpresentation`, and `devicewidth` for Live.
- **Sound in Play:** `cycle~`, `saw~`, `rect~`, `tri~`, `phasor~` and `noise~` sound through `*~`, `+~`, `selector~`, `lores~`, `line~`/`sig~`/`adsr~` into `ezdac~`, `dac~` or `plugout~`. The browser's own audio engine does the work (no C++ or WebAssembly needed); `tools/companion/audio.js` only wires it to match the patch. Quiet by default with a limiter; tap the speaker box to mute; `scope~` draws the real wave. On iPhone, silent mode mutes it.
- **Math tab:** one representative 0 to 100 slider. Buffer (grey hatch), hold range (amber), steps (green ticks), cap (red hatch) and output range (orange) are drawn on it; a graph shows the bent line of what it sends, and a second the smoothing ramp. Presets, then Add to patch builds the matching Max chain (`zmap`, `expr`, `scale`, `clip`, `pack`, `line~`). Source: `tools/companion/math.js`.
- **XY pad:** `pictslider`, Max's stock XY control. Two outlets (x, y, 0 to 127). Drag it in Play, place it in the Interface frame; it exports as a real `pictslider`.
- **Console tab, three modes.** Script and Trace (built in a claude.ai chat, modelled on the Dev Index console): snippets of this patch as colour-coded text, a faded copy to type over with a typing guide, saved phrases, Add to patch, a symbol key row; every box has Trace in console. Practice: a Max / DSP (gen~ codebox) / C++ / HTML pad with colours per language, faded next-line hints (Tab or tap), one-tap fixes for small slips, and a green tick that means "should work", never "tested". Nothing runs. Source: `tools/companion/console.js` (Script, Trace) and `practice.js`.
- **Modules:** ready-made patches from the Lab. **Clear canvas** sits at the top of the list; Undo brings the old patch back.
- Patches are kept in the phone's browser only. Export to keep or move one.

## Parked

Desktop Lab updates waiting for a go: [docs/later.md](docs/later.md).
