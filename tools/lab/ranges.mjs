// Range maths shared by the Lab, the phone companion and the tests.
// Two parts: the Math tab's rule set (hold, buffer, curve, output range, steps, cap), and tracing a value
// along the wires into an inlet, box by box, so each step can be drawn as a number line.
import { lib, sendsFloat } from './library.mjs';
import { outRange, inRange } from './rules.mjs';

export const fl = (v) => (Number.isInteger(v) ? v + '.' : String(+v.toFixed(6)));

// ---------- the Math tab's rule set, as a function of the input (0 to 100) ----------
export function mapRange(M, x, { cap = true } = {}) {
  let u = x;
  if (M.hold.on && x >= Math.min(M.hold.from, M.hold.to) && x <= Math.max(M.hold.from, M.hold.to)) u = Math.min(M.hold.from, M.hold.to);
  let t = u / 100;
  if (M.buffer.on) { const a = M.buffer.lo / 100, b = 1 - M.buffer.hi / 100; t = Math.max(0, Math.min(1, (t - a) / Math.max(1e-6, b - a))); }
  if (M.curve.on && M.curve.exp > 0) t = Math.pow(t, M.curve.exp);
  let y = M.scale.on ? M.scale.lo + t * (M.scale.hi - M.scale.lo) : t * 100;
  if (M.steps.on && M.steps.size > 0) y = Math.round(y / M.steps.size) * M.steps.size;
  if (cap && M.cap.on) y = Math.max(Math.min(M.cap.lo, M.cap.hi), Math.min(Math.max(M.cap.lo, M.cap.hi), y));
  return y;
}
// Input spans where each rule is in charge, for colouring the slider.
export function rangeZones(M) {
  const z = [];
  if (M.buffer.on) { if (M.buffer.lo > 0) z.push(['buffer', 0, M.buffer.lo]); if (M.buffer.hi > 0) z.push(['buffer', 100 - M.buffer.hi, 100]); }
  if (M.hold.on) z.push(['hold', Math.min(M.hold.from, M.hold.to), Math.max(M.hold.from, M.hold.to)]);
  if (M.cap.on) {
    let s = null;
    for (let x = 0; x <= 100.001; x += 0.25) {
      const capped = mapRange(M, x) !== mapRange(M, x, { cap: false });
      if (capped && s === null) s = x;
      if ((!capped || x > 99.9) && s !== null) { z.push(['cap', s, capped ? 100 : x]); s = null; }
    }
  }
  return z;
}
// Inputs where the stepped output changes value (null when there are too many to draw).
export function stepTicksOf(M) {
  if (!M.steps.on) return [];
  const t = []; let prev = mapRange(M, 0);
  for (let x = 0.1; x <= 100; x += 0.1) { const v = mapRange(M, x); if (v !== prev) { t.push(x); prev = v; } if (t.length > 80) return null; }
  return t;
}
// The same rules as a chain of Max boxes: [ref, box text, label].
export function rangeChain(M) {
  const c = [['flonum', 'flonum', 'Input 0 to 100']];
  c.push(M.buffer.on ? ['zmap', `zmap ${M.buffer.lo} ${100 - M.buffer.hi} 0. 1.`, 'Buffer'] : ['scale', 'scale 0. 100. 0. 1.', 'To 0 to 1']);
  if (M.curve.on) c.push(['expr', `expr pow($f1, ${fl(M.curve.exp)})`, 'Curve']);
  c.push(M.scale.on ? ['scale', `scale 0. 1. ${fl(M.scale.lo)} ${fl(M.scale.hi)}`, 'Output range'] : ['*', '* 100.', 'Back to 0 to 100']);
  if (M.steps.on) c.push(['expr', `expr floor($f1 / ${fl(M.steps.size)} + 0.5) * ${fl(M.steps.size)}`, 'Steps']);
  if (M.cap.on) c.push(['clip', `clip ${fl(Math.min(M.cap.lo, M.cap.hi))} ${fl(Math.max(M.cap.lo, M.cap.hi))}`, 'Cap']);
  if (M.smooth.on) c.push(['pack', `pack 0. ${M.smooth.ms}`, 'Value and glide'], ['line~', 'line~', 'Smooth']);
  return c;
}

// ---------- tracing a value along the wires ----------
const nums = (n) => n.syntax.trim().split(/\s+/).slice(1).map(Number);
const clamp = (v, a, b) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), v));
// What a box does to a number arriving at its left inlet. null: we can't follow it through this box.
export function transferOf(n) {
  const a = nums(n), whole = !sendsFloat(n), out = (v) => (whole ? Math.trunc(v) : v);
  switch (n.ref) {
    case 'scale': case 'zmap': {
      if (a.length < 4 || !a.slice(0, 4).every(Number.isFinite)) return null;
      const [i0, i1, o0, o1] = a;
      return { kind: n.ref, fn: (v) => { let t = (v - i0) / (i1 - i0 || 1); if (n.ref === 'zmap') t = clamp(t, 0, 1); return out(o0 + t * (o1 - o0)); }, cut: n.ref === 'zmap' ? [i0, i1] : null, flips: (i1 - i0) * (o1 - o0) < 0, whole };
    }
    case 'clip': return a.length >= 2 && a.every(Number.isFinite) ? { kind: 'clip', fn: (v) => out(clamp(v, a[0], a[1])), cut: [a[0], a[1]], whole } : null;
    case 'number': case 'int': return { kind: 'int', fn: Math.trunc, whole: true };
    case 'flonum': case 'float': return { kind: 'float', fn: (v) => v, whole: false };
    case '+': return Number.isFinite(a[0]) ? { kind: '+', fn: (v) => out(v + a[0]), whole } : null;
    case '-': return Number.isFinite(a[0]) ? { kind: '-', fn: (v) => out(v - a[0]), whole } : null;
    case '*': return Number.isFinite(a[0]) ? { kind: '*', fn: (v) => out(v * a[0]), flips: a[0] < 0, whole } : null;
    case '/': return Number.isFinite(a[0]) && a[0] !== 0 ? { kind: '/', fn: (v) => out(v / a[0]), flips: a[0] < 0, whole } : null;
    default: return null;
  }
}
// Boxes a value starts from: a control with a known range.
const ROOT_RANGE = { slider: [0, 127, true], pictslider: [0, 127, true], 'live.dial': [0, 127, false], toggle: [0, 1, true], multislider: [0, 1, false] };
function rootRange(state, n, o) {
  if (n.ref === 'live.dial' && o === 1) return [0, 1, false];
  return ROOT_RANGE[n.ref] || outRange(state, n, o);
}
const extent = (fn, [lo, hi], steps = 240) => { let a = Infinity, b = -Infinity; for (let k = 0; k <= steps; k++) { const v = fn(lo + ((hi - lo) * k) / steps); if (v < a) a = v; if (v > b) b = v; } return [a, b]; };

// Follows left-inlet wires upstream from inlet i of box `b` to the control the value starts at.
// Returns { stages, inlet, reason } where stages run from the root down: each has the box, the range of
// what it sends, whether it is whole numbers, and what it does to the probe value.
export function traceInto(state, b, i = 0) {
  const byId = (id) => state.nodes.find((x) => x.id === id);
  const feed = (n, inlet) => state.edges.find((e) => e.b === n.id && e.i === inlet && e.on !== false);
  const up = []; let e = feed(b, i), guard = 0;
  if (!e) return { stages: [], reason: 'Nothing is wired into this inlet.' };
  while (e && guard++ < 12) {
    const a = byId(e.a); if (!a) break;
    const t = transferOf(a), r = rootRange(state, a, e.o);
    up.unshift({ n: a, o: e.o, t });
    if (!t || ROOT_RANGE[a.ref]) break;
    const next = feed(a, 0); if (!next) break; e = next;
  }
  const root = up[0], rr = rootRange(state, root.n, root.o);
  if (root.n.ref === 'button' || root.n.ref === 'metro' || root.n.ref === 'loadbang') return { stages: [], reason: `${root.n.name} sends a bang, not a number: there's no range to follow.` };
  if (!rr) return { stages: [], reason: `Can't tell what range ${root.n.name} sends.` };
  const stages = [{ n: root.n, kind: 'root', lo: rr[0], hi: rr[1], whole: !!rr[2], fn: (v) => v }];
  for (const s of up.slice(1)) {
    if (!s.t) { stages.push({ n: s.n, kind: 'unknown' }); break; }
    const prev = stages[stages.length - 1], into = [prev.lo, prev.hi], f = (v) => s.t.fn(prev.fn(v));
    const [lo, hi] = extent(f, [stages[0].lo, stages[0].hi]);
    stages.push({ n: s.n, kind: s.t.kind, lo, hi, whole: s.t.whole, fn: f, flips: !!s.t.flips, cut: s.t.cut ? [Math.min(...s.t.cut), Math.max(...s.t.cut)] : null, into });
  }
  const want = inRange(b, i);
  return { stages, inlet: { n: b, i, want: want ? { lo: want[0], hi: want[1], unit: want[2] } : null }, reason: stages.some((s) => s.kind === 'unknown') ? `The trace stops at ${stages.find((s) => s.kind === 'unknown').n.name}: Field can't follow a value through it.` : '' };
}
// The value at each stage for a probe at the root (root units).
export const probeAt = (trace, v) => trace.stages.filter((s) => s.fn).map((s) => s.fn(v));
export const canTrace = (n) => !!lib[n?.ref];
