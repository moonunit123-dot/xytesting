# Field companion: artifact ahead of source

`dist/field-companion-artifact.html` is a snapshot of the published Field companion artifact (16 Dec 2026).
It is ahead of `tools/companion/` and `dist/field-companion.html`, which `npm run companion` builds.

What only the snapshot has so far:
- Build tab: device face with layers, borders, see-through, colour picker, .amxd import and download
- Build and Patch as one device: patch controls can go on the face; Build's boxes show in Patch (marked ◆)
- Wire it up: traces what each control drives from the wiring, not its name
- Starting sets (XY, control surface, filter, delay, display, menus and selectors)
- Patch: Select all, Organise, Pack into [p] subpatchers
- New library objects (delay, filters, Live API, more live.* controls)

Next step: split the snapshot back into `tools/companion/*.js` and `tools/lab/*.mjs` so `npm run companion`
rebuilds it. Until then, do not run `npm run companion` expecting these features in `dist/field-companion.html`.
