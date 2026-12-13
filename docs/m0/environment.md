# FIELD environment (Gate 0), 13 Dec 2026

| Item | Result | Evidence |
|---|---|---|
| Mac | macOS, Apple Silicon (arm64), MacBook Pro | device info |
| Live | Ableton Live 12 Beta, 12.4.25b1, build 2026-10-28 | About dialog screenshot, read at low zoom: re-confirm |
| Max for Live | present in Live (Max 9 expected with 12.4): NOT verified | pending |
| Standalone Max | none found in Applications | app list |
| Serum 2 FX | not checked (Plug-ins browser shows many AU/VST3 entries) | pending |
| Sample rate / buffer | not checked (Live Settings window was already open) | pending |
| Max search paths | not checked | pending |
| Terminal checks (sw_vers, git, node, cmake, Xcode) | NOT run: my shell is a Linux VM, can't see the Mac | needs Mac terminal |
| Live account details | serial number visible in About: deliberately not recorded | |

Note: this is a Beta build, so spec "GATE" items matter more than usual.

## Pinned SDKs (git submodules, cloned 13 Dec 2026, not built)
| Path | Commit | Note |
|---|---|---|
| third_party/max-sdk | 15b6fe1 (v8.2.0-16) | MIT-style licence (LICENSE.md) |
| third_party/min-api | ad68697 (v0.6.9-47) | MIT; brings readerwriterqueue, mock, max-sdk-base |
| source/max-sdk-base | 6c139d2 (v1.0.0-14) | from the repo's own template |
No native compilation in M0. These are references until profiling shows a missing capability (spec 02).
