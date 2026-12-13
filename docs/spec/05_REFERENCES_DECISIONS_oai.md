# 05 | References, provenance and decisions

## User-derived reference
The product intent is grounded in the conversation and user's description of the Serum 2 FX XY experiment: Balance fades B1 to B2, Blend tailors multiple local effects, B1 is airier with high-pass/reverb/delay, B2 is darker with low-pass/dull distortion. Native XY wrapper and Serum modulation matrix serve as conceptual references. This brief does not claim to extract exact screenshot settings, installed versions or proprietary preset internals. Prior lesson examples are illustrative, not tested source. No screenshot or copyrighted preset copied into this archive.

## Official references checked 2026-12-13
- Cycling '74 Max User Guide: https://docs.cycling74.com/userguide/
- JavaScript (modern/legacy runtimes): https://docs.cycling74.com/userguide/javascript/
- JS API: https://docs.cycling74.com/apiref/js/
- v8: https://docs.cycling74.com/reference/v8/
- v8ui: https://docs.cycling74.com/reference/v8ui/
- Scripting: https://docs.cycling74.com/userguide/scripting_overview/
- Live API objects: https://docs.cycling74.com/reference/live.path ; https://docs.cycling74.com/reference/live.object ; https://docs.cycling74.com/reference/live.remote~
- Device freezing: https://docs.cycling74.com/userguide/m4l/live_sharing/
- Max SDK: https://github.com/Cycling74/max-sdk
- Min-DevKit: https://github.com/Cycling74/min-devkit
- Ableton Max for Live manual: https://www.ableton.com/en/manual/max-for-live/
- Ableton M4L devices: https://www.ableton.com/en/live-manual/12/max-for-live-devices/
- MPE FAQ: https://help.ableton.com/hc/en-us/articles/360019144999-MPE-in-Live-FAQ
- Extensions SDK: https://www.ableton.com/en/live/extensions/
- Extensions FAQ: https://help.ableton.com/hc/en-us/articles/27303428331420-Ableton-Extensions-FAQ

## Further verification before optional work
GenExpr, native plugin targets, RNBO licensing, C++ ABI and exact SDK versions require review at time of implementation. Start with installed Max help and matching documentation, not latest docs alone. Confirm UI and MPE object behavior empirically. No external SDK is needed for ordinary M4L scripts.

## Decision register
Accepted intent: effect-agnostic XY; smoothing and relationship mapping; guard against excessive gain/feedback; harmonic edge; compact three controls and options; code-driven agent workflow. Proposed: dual-device topology (stock Guard rack first), linear default crossfade, 16 routes, JS pure core, Max-generated wrappers, local test gates, illustrative curve/range/default values. Deferred: own DSP buses, native VST, SDK extension, custom externals, MPE independence, audio-only variant. Unverified: installed software versions/licences, actual Serum mapping, device packaging, runtime, audio measurements. No actual local setup performed.
