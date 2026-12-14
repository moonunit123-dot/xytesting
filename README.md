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

**One shared canvas (15 Dec 2026).** The Lab page is now the Field companion's own canvas, Math tab and Console, with the Lab panel beside it. Both are built from `tools/companion/` by `npm run companion`, which writes `dist/field-companion.html` (phone artifact) and `tools/lab/index.html` (this page; generated, don't edit it). Everything in the companion section below works here too: touch and mouse, devices, Play with sound, the Interface frame, the XY pad, Math and Console. The previous Lab is kept at http://127.0.0.1:5177/classic.html (`tools/lab/classic.html`, `lab.mjs`).

- **Desktop only (`tools/companion/labBridge.js`):** the patch saves to `sessions/lab-state.json` through the server instead of the browser, and reloads live when Claude edits the file (Undo reverses Claude's edit; it re-reads the file after a dropped connection). Clicking a box or wire shows it in the side panel rather than a sheet: **Max**, **Script** (v8) and **Message**, ports, Audulus equivalent, editable name, text and notes, Include in build, Trace in console, Duplicate, Collect, Copy, Delete. Wires show the verdict with one-click fixes.
- **Side panel:** Check and build (every issue with fixes, Build .maxpat writes and checks a real patch), translation (message trace, `.maxpat` JSON, v8 patcher script), Max link (the `/xy` OSC pad and Max's log), Notes with Claude (notes, collected items, backup and import).
- **Handbook tab:** every object as a card; clicking one shows it in the side panel with Add to patch.
- **Ranges on wires:** a wire (or a box with something wired into it) shows the value's journey as stacked number lines, one per box: dotted guides from line to line (they cross where a range flips), hatching where a `clip` or `zmap` cuts values off, ticks for whole numbers, the inlet's useful range as a green band, and a probe to drag. It follows `scale`, `zmap`, `clip`, number boxes and `+ - * /`; the maths is `tools/lab/ranges.mjs` (tested), shared with the Math tab. Also on the phone, in a wire's sheet.
- **Keys:** ⌘Z and ⇧⌘Z undo and redo, Delete removes the selected box or wire, wheel or trackpad moves the view, ⌘ + wheel zooms, double-click on empty space fits.
- Gone from the classic Lab: the zoom buttons (use ⌘ + wheel or double-click), the fixed 1200 × 900 canvas, and the description line under the title (it shows in the status line when a patch loads).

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
