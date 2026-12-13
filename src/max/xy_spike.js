// FIELD M0 spike: v8 adapter. Receives "xy x y", emits balance pair. Untested in Max until Gate 2 step 2.
inlets = 1;
outlets = 2;
function xy(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  x = Math.max(0, Math.min(1, x));
  y = Math.max(0, Math.min(1, y));
  outlet(1, y);      // out 1: Y
  outlet(0, x);      // out 0: X (right-to-left, X last)
}
if (typeof module !== 'undefined') module.exports = { xy };
