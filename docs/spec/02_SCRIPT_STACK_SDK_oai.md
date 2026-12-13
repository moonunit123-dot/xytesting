# 02 | Script stack, APIs and SDK strategy

## Adopt now
| Layer | Technology | Contract |
|---|---|---|
| Build tooling | Node.js (external CLI) or Python | deterministic JSON patch generation; schema and graph validation |
| Pure control core | plain JavaScript | deterministic math, no Max globals, no GUI or filesystem dependencies |
| Max adapter | v8 | named messages, inlets/outlets, explicit ordering, rate-limited delivery |
| UI | v8ui / mgraphics | XY hit testing, rendering, drag/release, presentation; no DSP work |
| Host | Live Object Model + Live API | live.path, live.object, live.observer, live.remote~; live.map if supported |
| MIDI | native Max MIDI objects + JS rules | parse/emit notes and expression, preserve channel/timing and releases |
| DSP | MSP stock objects; optional gen~ | line~ ramps, signal gain, optional custom sample algorithms |
| State | Live parameters, pattr/dict or verified equivalent | project recall, preset schema and migration |

No native SDK is required for the initial Max device. V8 is not Node.js, a browser or a VST SDK. Avoid DOM, npm imports, timers, Node filesystem calls in the embedded scripts unless explicitly supported. Keep pure modules testable in external Node and bundle/adapt them for the verified embedded JS runtime; verify module-loading method rather than assuming CommonJS/ESM. Use JS source plus Max help examples as reference. Node for Max is optional out-of-process tooling, not the real-time audio or critical MIDI path.

## Interfaces and examples
Input message `xy x y` normalized 0..1 (Y increases upward); atomic coordinate pair. Native automatable parameters bridge to same state reducer. Coalesce GUI drag updates to bounded control cadence (proposed 60 Hz), never coalesce or drop note-offs. Recompute on every relevant source/aux/depth edit, not just hot inlet input. Output per-destination target and mapping status. Use explicit trigger ordering; avoid relying on patch cord visual order.

Illustrative pure JavaScript (not a tested patch):
```js
const clamp = (x, lo=0, hi=1) => Math.max(lo, Math.min(hi,x));
function balance(x, law='linear') {
  x=clamp(x);
  return law==='equalPower' ? [Math.cos(x*Math.PI/2),Math.sin(x*Math.PI/2)] : [1-x,x];
}
function route(source, base, depth, aux=1, bipolar=false, exponent=1) {
  const s = bipolar ? 2*clamp(source)-1 : clamp(source);
  const curved = Math.sign(s)*Math.pow(Math.abs(s),exponent);
  return clamp(base + depth*curved*clamp(aux));
}
```
Reject NaN/infinite values at the adapter boundary. Route example uses normalized additive depth; crossfade gains are linear amplitudes, not blindly mapped normalized dB faders. Convert according to actual destination semantics. Sum contributions per destination once, clamp once, then smooth; do not run two competing remote writers. See product spec for safe bounds and discrete parameters.

V8 adapter skeleton (illustrative; verify installed runtime):
```js
inlets = 1;
outlets = 2;
function xy(x,y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  x = Math.max(0,Math.min(1,x));
  outlet(1,x);
  outlet(0,1-x);
}
```
Graph generator emits `patcher.boxes[].box` with unique id, maxclass, text and patching_rect; `patcher.lines[].patchline` with source/destination `[id,port]`. Preserve actual template metadata and device-specific IO. Validate unique IDs, endpoint existence, legal inlet/outlet counts where known, required dependencies and presentation bounds. Example fragment:
```json
{"boxes":[{"box":{"id":"obj-1","maxclass":"flonum","patching_rect":[20,20,70,22]}},{"box":{"id":"obj-2","maxclass":"newobj","text":"* 0.5","patching_rect":[20,70,70,22]}}],"lines":[{"patchline":{"source":["obj-1",0],"destination":["obj-2",0]}}]}
```
Patcher scripting (`this.patcher.newdefault`, `connect`) useful for exploratory scaffolding, not default runtime topology changes. Never dynamically edit audio graph while performing unless validated.

## Live binding strategy
Wait for device initialization (e.g. live.thisdevice); discover via supported LOM paths, select by user interaction and validate DeviceParameter capability, min/max, quantized status and availability. Use live.remote~ for continuous ownership where supported; live.object for discovery and discrete writes as appropriate, with deferred non-audio-thread operations. Read documented threading restrictions; never call Live API from real-time DSP. Inspect `live.remote~` normalized mode, smoothing and persistence in installed version. Remote mapping may take over automation; disclose to user, unbind explicitly on request, handle invalid IDs and restore ownership. Store path/identity metadata and verified persistent binding; never assume bare runtime IDs uniquely survive all edits/sets. On ambiguous restore leave unbound. Limit mapping to same track initially, avoid self-recursive mapping, never auto-map feedback or master volume. VST parameters must be exposed by host; cannot inspect private internals.

## Smoothing stack
Control-rate target calculation, then one intentional ramp/filter at destination adapter. MSP `line~` can ramp over ms; GenExpr one-pole optional for custom DSP. Do not double-smooth indiscriminately. Separate UI animation from control and audio. A 48 kHz stream has 480 samples per 10 ms; 60 Hz UI is not sample rate. Remote destinations may apply their own internal smoothing or quantization; measure actual behavior.

## Native/optional SDK decision matrix
- Cycling '74 Max SDK (C/C++): only if profiling establishes a missing capability; use official repository, pin release/commit and dependencies, check CMake requirements for that revision. Xcode/CLT, arm64 target matching host, signing/quarantine and deployment target checks. Build a minimal example first; no arbitrary binary downloads. Min-DevKit is a modern C++ alternative, not required alongside Max SDK. Native externals must be packaged and tested on each supported architecture. Avoid heap allocation, locks, blocking I/O in audio callback.
- Ableton Extensions SDK: optional later companion for setup/discovery/preset orchestration. Official docs identify Live 12.4.5 introduction and Suite context; verify entitlement/version and API capabilities locally. Do not treat as real-time DSP or assume it can create all mappings. No dependency in MVP.
- RNBO: possible DSP export route if portability justified; verify licence and supported target. Live API and UI do not automatically export as portable plugin behavior.
- JUCE / VST3 / AU: later independent product, C++/CMake/Xcode; review JUCE licensing, Steinberg VST3 SDK and Apple requirements when needed. Conventional native plugins cannot freely map neighbouring Live devices. A native port changes the product unless host integration remains a separate layer.

See 05 for official reference links. No SDK cloning or compilation is authorized by this brief itself.
