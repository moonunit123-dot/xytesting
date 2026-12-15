# Live and Max remote control: spec v0.1

Status: draft, from the FIELD M0 session of 15-12. Companion to the `live-max-takeover` skill (the runbook); this document is the why, the targets and the navigation key.

## 1. Purpose

Make a remote-control takeover of Ableton Live and Max effective and efficient once deployed. The first run worked, but most of its time went on discovery and small problem solving (where is Edit, which Space is the editor on, why did the change not stick). The refinement focus is to remove that discovery cost by moving the problem solving to a quick user-and-agent exchange before control starts.

## 2. Principle

1. Describe, map, then drive. The user describes the problem, the agent maps it (a static diagram or a short numbered plan), the user confirms, and only then does the agent take the screen.
2. Remote control is for execution, not exploration. If a step is unknown, ask or sketch; do not probe the UI.
3. The user can unblock faster than the agent can discover. One annotated screenshot (see 4.1) replaced several rounds of guessing.

## 3. Roles

| Step | User | Agent |
| --- | --- | --- |
| Describe the problem | Says what and where, may annotate a screenshot | Restates it in one line |
| Map it | Confirms | Writes numbered plan or static diagram, names the target chain/device |
| Pre-flight | Closes Max windows, static Dock, selects target, says "go" | Checks the list, requests access |
| Execute | Hands off the mouse | Drives, screenshots after each state change |
| Verify | Reads the result | Reports verified vs not verified |

## 4. Navigation key (screenshots)

Each image is a known-good state. The agent compares the live screen to these before clicking.

### 4.1 Rack and device, annotated

![Rack and device annotated](img/01-rack-and-device-annotated.png)

The user's own arrows. Left to right: **Map** (rack mapping mode), **Chain / Hide** (chain list toggle), the chain rows **OUTPUT1 / OUTPUT2**, and on the Max device the title-bar **Edit** icon (first icon, far left of the four). The four title-bar icons are, in order: Edit, hot-swap, save, menu. They look alike; always zoom before clicking.

### 4.2 Live with the finished device (end state)

![Live end state](img/02-live-device-presentation.jpg)

Target state after a build: device title reads `FIELD xfade`, compact panel visible (Macro dial, Side toggle, Law menu, Level dial, dB readout). If the device shows the raw patch (plugin~ and wires) instead, "Open in Presentation" is not set (see 4.5).

### 4.3 Edit pressed, editor still loading

![Max Console while loading](img/03-max-console-loading.jpg)

After pressing Edit, Max can show only the Max Console on an empty desktop for a few seconds. Wait 3 to 5 seconds and re-screenshot. Do not press Edit again, as that spawns stale editor windows.

### 4.4 Editor open, patch pasted

![Editor with pasted patch](img/04-max-editor-pasted.jpg)

Title reads `Max Audio Effect (unlocked)` before first save. The editor lives on its own Space; ctrl+right/left moves between it and Live. Paste works with the JSON snippet from `patches/generated/`.

### 4.5 Patcher inspector, Open in Presentation

![Patcher inspector](img/05-patcher-inspector-presentation.jpg)

Deselect everything, open the sidebar Inspector, click the small diamond button at its top. Inspector title becomes `<device>.amxd inspector`. Under View, tick **Open in Presentation**. The cmd+alt+e view toggle alone is not saved.

## 5. Efficiency targets

| Measure | First run | Target |
| --- | --- | --- |
| Discovery clicks before the first useful action | about 15 | 0 to 2 |
| Stale or duplicate editor windows created | several | 0 |
| Wrong-icon clicks (hot-swap, show in browser) | 2 | 0 |
| Pre-flight done by user before "go" | ad hoc | checklist, under 30 seconds |
| Agent asks user a question mid-run | rare | only at a stop condition |

## 6. Pre-flight checklist (user)

1. Close all Max editor and console windows; Max not full screen.
2. Dock static; pointer off the left edge.
3. Max for Live browser category open and wide enough to read.
4. Target chain/device selected.
5. Scratch set confirmed, or say it is not.
6. Say "go", then hands off the mouse.

## 7. Agent rules

- Assess the route first. Files, clipboard and scripts beat screen control.
- Full-size screenshots only for coordinates; zoom before clicking small icons.
- Release app_* locks before full-screen tools; release full control when done.
- One Edit press per device; wait for the editor.
- Patcher attributes the JSON cannot carry (Open in Presentation) are set via the inspector.
- After every state change take a screenshot and compare it with section 4.
- Stop and ask after 2 to 3 failed attempts at one step, or before anything destructive, outside the scratch set, or over 30 to 45 minutes.

## 8. Open items

- Pre-fill a library of known-good screenshots for Live's other panels (mapping browser, Max MIDI Effect, Instrument) so the key covers more than audio effects.
- Capture the Map workflow: click Map, click the device dial, set Min/Max, click Map again.
- Decide where the key lives long term (repo docs, or vault Claude/ folder as a hub note).
- Verify on real audio: levels, macro mapping, protection chain (still untested from M0).
