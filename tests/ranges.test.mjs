import test from 'node:test';
import assert from 'node:assert/strict';
import { mapRange, rangeZones, rangeChain, stepTicksOf, traceInto, probeAt } from '../tools/lab/ranges.mjs';

const OFF = { on: false };
const M0 = { hold: { ...OFF, from: 40, to: 60 }, buffer: { ...OFF, lo: 5, hi: 5 }, curve: { ...OFF, exp: 2 }, scale: { ...OFF, lo: 0, hi: 100 }, steps: { ...OFF, size: 10 }, cap: { ...OFF, lo: 0, hi: 100 }, smooth: { ...OFF, ms: 50 } };
const with_ = (o) => ({ ...structuredClone(M0), ...o });

test('math rules: blank passes the input through', () => {
  assert.equal(mapRange(M0, 37), 37);
  assert.deepEqual(rangeZones(M0), []);
  assert.deepEqual(rangeChain(M0).map((c) => c[1]), ['flonum', 'scale 0. 100. 0. 1.', '* 100.']);
});
test('math rules: buffer, output range, steps and cap apply in order', () => {
  const M = with_({ buffer: { on: true, lo: 10, hi: 10 }, scale: { on: true, lo: 0, hi: 1000 }, steps: { on: true, size: 100 }, cap: { on: true, lo: 0, hi: 800 } });
  assert.equal(mapRange(M, 5), 0);            // inside the low buffer
  assert.equal(mapRange(M, 50), 500);
  assert.equal(mapRange(M, 95), 800);         // capped
  assert.equal(mapRange(M, 95, { cap: false }), 1000);
  assert.ok(rangeZones(M).some(([k]) => k === 'cap'));
  assert.ok(stepTicksOf(M).length >= 8);
  assert.deepEqual(rangeChain(M).map((c) => c[0]), ['flonum', 'zmap', 'scale', 'expr', 'clip']);
});
test('math rules: flipped output range runs backwards', () => {
  const M = with_({ scale: { on: true, lo: 1, hi: 0 } });
  assert.equal(mapRange(M, 0), 1); assert.equal(mapRange(M, 100), 0);
});

const N = (id, ref, syntax) => ({ id, ref, x: 0, y: id * 60, name: ref + id, syntax, desc: '', on: true });
test('trace: slider through scale and clip into lores~ cutoff', () => {
  const s = { nodes: [N(1, 'slider', 'slider'), N(2, 'scale', 'scale 0 127 0. 10000.'), N(3, 'clip', 'clip 20. 8000.'), N(4, 'lores~', 'lores~')],
    edges: [{ a: 1, o: 0, b: 2, i: 0 }, { a: 2, o: 0, b: 3, i: 0 }, { a: 3, o: 0, b: 4, i: 1 }], notes: [], collection: [], next: 5 };
  const t = traceInto(s, s.nodes[3], 1);
  assert.deepEqual(t.stages.map((x) => x.kind), ['root', 'scale', 'clip']);
  assert.equal(t.stages[0].lo, 0); assert.equal(t.stages[0].hi, 127);
  assert.equal(Math.round(t.stages[1].hi), 10000);
  assert.deepEqual([t.stages[2].lo, t.stages[2].hi], [20, 8000]);
  assert.deepEqual(t.stages[2].cut, [20, 8000]);
  assert.deepEqual(t.inlet.want && [t.inlet.want.lo, t.inlet.want.hi], [20, 20000]);
  const [, mid, out] = probeAt(t, 127); assert.equal(Math.round(mid), 10000); assert.equal(out, 8000);
});
test('trace: whole-number scale truncates and a flip is spotted', () => {
  const s = { nodes: [N(1, 'slider', 'slider'), N(2, 'scale', 'scale 0 127 10 0'), N(3, 'number', 'number')],
    edges: [{ a: 1, o: 0, b: 2, i: 0 }, { a: 2, o: 0, b: 3, i: 0 }], notes: [], collection: [], next: 4 };
  const t = traceInto(s, s.nodes[2], 0);
  assert.equal(t.stages[1].flips, true); assert.equal(t.stages[1].whole, true);
  assert.equal(probeAt(t, 64)[1], Math.trunc(10 - (64 / 127) * 10));
});
test('trace: reports when nothing is wired or a box can not be followed', () => {
  const s = { nodes: [N(1, 'slider', 'slider'), N(2, 'expr', 'expr $f1 * 2'), N(3, 'number', 'number')],
    edges: [{ a: 1, o: 0, b: 2, i: 0 }, { a: 2, o: 0, b: 3, i: 0 }], notes: [], collection: [], next: 4 };
  assert.match(traceInto(s, s.nodes[0], 0).reason, /Nothing is wired/);
  const t = traceInto(s, s.nodes[2], 0);
  assert.ok(t.reason);
});
