---
type: parked
code: 1.2.6
updated: 15-12
status: parked
---

# 1.2.6 FIELD XY pad (field-scope-v1)

Hub: [[DEV - Audio Visual/README]] (link back from the hub not added yet, needs Paddy's yes).

## What it is
Max for Live XY pad that drives rack macros (Balance Fade, Blend) by name, wherever the device sits in a chain. Pad, on/off gate, invert Y, scope and macro writing confirmed working by Paddy on 15-12.

## Why
Simple XY control for the Field-xfade rack, with a heat overlay as a cosmetic layer over the functional pad.

## Where things are (repo xytesting)
- patches/generated/field-scope-v1.amxd and xy_heat.js (keep together)
- src/max/xy_heat.js
- docs/m0/LIVE_MAX_REMOTE_CONTROL_SPEC.md (remote control spec and navigation key)
- Skill proposal: live-max-takeover

## Open
- Heat overlay: v8ui can't find xy_heat.js. Try ~/Documents/Max 9/Library or freeze the device.
- M0 checks still to run: test-tone levels, MIDI Effect pass-through, protection chain.
- Git: commits unpushed (push from GitHub Desktop or terminal), new files uncommitted.

## Next small step
Fix the overlay file path, then re-test field-scope-v1 in Live.
