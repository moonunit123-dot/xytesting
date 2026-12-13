# FIELD M0 spike results (Gate 2), 13 Dec 2026, evening

Host: Ableton Live 12 Beta 12.4.25b1 on Apple Silicon. Scratch set with one audio track. Nothing saved, nothing from Live's own device source copied.

| Step | Result | Evidence |
|---|---|---|
| 1a Blank Max Audio Effect from Live browser | PASS: loads, template shows plugin~ -> plugout~ | screenshot in session |
| 1b Audio pass-through test tone | NOT RUN | |
| 1c Blank Max MIDI Effect, note/CC pass-through | NOT RUN (no MIDI track in scratch set) | |
| 2a `v8` object available in bundled Max | PASS: instantiates as a normal object box | screenshot |
| 2b `v8ui` available | PASS: instantiates (UI square appears) | screenshot |
| 2c xy_spike.js message test, drag/release, live.* automation | NOT RUN | src/max/xy_spike.js is untested source |
| 3 Mapping (rack macro, Serum 2 FX, live.remote~) | NOT RUN | |
| 4 Harmonic path, note-off pairing, pitch bend | NOT RUN | |
| 5 Utility/Compressor/Limiter protection | NOT RUN | |

Max version: NOT READ. About Max did not show on screen; the standalone Max app (open on this Mac) also shows an authorization window. Record from Live: Help > or Max editor Help > About.

Observations
- The Max editor opens as a separate, full-screen Max window. Live and Max windows capture badly in background mode, so every step here needed full-screen control.
- Two Max processes are running: the standalone Max app and the Live editor.

Verdict: M0 NOT passed. No incompatibility found so far; v8/v8ui being present removes the main stack risk.
