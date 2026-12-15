// xy_heat.js - cosmetic heat overlay for the XY pad (v8ui). Draws only; takes no mouse input.
// Messages: x <0..127>, y <0..127> (y=0 is the bottom, as the pictslider reports it), clear.
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
inlets = 1;
outlets = 0;

var N = 32;                 // heat grid resolution
var heat = new Float32Array(N * N);
var px = 0.5, py = 0.5;     // last pad position, 0..1
var DECAY = 0.93;           // per frame; lower = shorter trail
var SPLAT = 3.0;            // splat radius in cells
var GAIN = 0.35;            // heat added per message
var live = false;

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

function x(v) { px = clamp(v, 0, 127) / 127; splat(); }
function y(v) { py = clamp(v, 0, 127) / 127; splat(); }
function clear() { heat.fill(0); live = false; mgraphics.redraw(); }

function splat() {
  var cx = px * (N - 1), cy = (1 - py) * (N - 1);   // flip: grid row 0 is the top
  var r = Math.ceil(SPLAT) + 1;
  for (var j = Math.max(0, Math.floor(cy) - r); j <= Math.min(N - 1, Math.floor(cy) + r); j++) {
    for (var i = Math.max(0, Math.floor(cx) - r); i <= Math.min(N - 1, Math.floor(cx) + r); i++) {
      var d2 = (i - cx) * (i - cx) + (j - cy) * (j - cy);
      var w = Math.exp(-d2 / (SPLAT * SPLAT * 0.5));
      var k = j * N + i;
      heat[k] = Math.min(1, heat[k] + GAIN * w);
    }
  }
  live = true;
}

function tick() {
  if (!live) return;
  var any = false;
  for (var k = 0; k < heat.length; k++) {
    heat[k] *= DECAY;
    if (heat[k] < 0.015) heat[k] = 0; else any = true;
  }
  mgraphics.redraw();
  if (!any) live = false;
}

function ramp(h) {            // transparent -> deep red -> amber -> pale yellow
  var a = Math.min(1, h * 1.1);
  if (h < 0.5) { var t = h / 0.5; return [0.55 + 0.4 * t, 0.08 + 0.3 * t, 0.05, a]; }
  var u = (h - 0.5) / 0.5;
  return [0.95 + 0.05 * u, 0.38 + 0.52 * u, 0.05 + 0.6 * u, a];
}

function paint() {
  var w = mgraphics.size[0], hgt = mgraphics.size[1];
  var cw = w / N, ch = hgt / N;
  for (var j = 0; j < N; j++) {
    for (var i = 0; i < N; i++) {
      var h = heat[j * N + i];
      if (h <= 0) continue;
      var c = ramp(h);
      mgraphics.set_source_rgba(c[0], c[1], c[2], c[3] * 0.85);
      mgraphics.rectangle(i * cw, j * ch, cw + 0.5, ch + 0.5);
      mgraphics.fill();
    }
  }
}

function onresize() { mgraphics.redraw(); }

var timer = new Task(tick, this);
timer.interval = 33;
timer.repeat();
