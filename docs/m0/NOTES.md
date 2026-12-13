# FIELD M0: environment, compatibility, prototype

> SUPERSEDED in part (13 Dec, after reading the FIELD spec): the hand-built `FIELD M0.amxd` and the jweb approach break spec rules (wrapper must come from a real blank Max for Live device; stack is v8/v8ui). Keep as throwaway; do not build on it. See `environment.md` and `src/`.

Status: prototype built, NOT yet opened in Live (nothing here could launch Live). Claude is sole integrator.

## Environment manifest
| Item | Finding | Source |
|---|---|---|
| Mac | macOS, arm64, MacBook Pro | device info |
| Ableton | "Ableton Live 12 Beta", running. Exact build unverified | app list |
| Max / M4L | No standalone Max app found. Live bundles Max for Live; version unverified | app list |
| Node on Mac | Not checked (shell is a Linux VM, can't see Mac tools). Mac Claude app ships Node 24 | device info |
| Spec package | Only 3 XY pad HTMLs + README.txt | zip |

## Script stack (chosen)
HTML pad -> jweb `window.max.outlet` -> native Max objects. No Node for Max, no externals, no compilation, no installs.
Rejected: Node for Max (extra runtime), v8/js (not needed for M0), native externals (compilation).

## Pad contract (from README.txt)
x,y 0..1 (y up), `xy` CustomEvent, parent.postMessage, window.xyPad. M0 bridge adds one listener only; original pad code untouched.

## Compatibility
- jweb + window.max.outlet: needs Max 8.x+ (Live 12 bundles Max 8). Expected OK, untested.
- .amxd written by hand (header 'aaaa' audio effect + JSON). Format is undocumented by Ableton; Live may reject it.
- jweb url is relative ("field_m0_pad.html"); may need the file beside the device or on Max's search path.
- Pad is Light XY (cream); Dusk/Pocket are the same code with different colour/node.

## Test (needs Paddy, ~2 min)
1. Put both files in one folder. Drag `FIELD M0.amxd` onto an audio track.
2. Drag in the pad: dials X and Y should move. Map them from Live's Configure/Map.
3. If it fails: open the device's Max window and send me the Max console text.

## Blockers
1. `00_README_oai.md` and `01_WORKFLOW_SETUP_oai.md` are missing from the zip and from DEV. Governance and full spec unread.
2. Live/Max exact versions unverified (needs screen access or you reading Live > About).
3. Hand-built .amxd unproven. Fallback: a Max .maxpat you save as a device.
