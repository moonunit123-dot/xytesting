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
