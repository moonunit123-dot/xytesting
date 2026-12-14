import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { recipes, recipeState, entries, validState } from '../tools/lab/library.mjs';
import { toMaxpat, checkPatch, toV8Builder, messageTrace, contextText } from '../tools/lab/patch.mjs';
import { encode, decode } from '../tools/osc.mjs';

const full = (r) => ({ ...recipeState(r), notes: [], collection: [] });

test('library entries are complete', () => {
  for (const e of entries) for (const k of ['id', 'name', 'maxclass', 'syntax', 'js', 'msg']) assert.ok(e[k] !== undefined, `${e.id} missing ${k}`);
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
});

for (const [i, r] of recipes.entries()) test(`recipe ${i} "${r.name}" builds clean`, () => {
  const s = full(r);
  assert.ok(validState(s));
  const m = toMaxpat(s);
  assert.equal(m.patcher.boxes.length, r.items.length);
  assert.equal(m.patcher.lines.length, r.links.length);
  const c = checkPatch(s, m);
  assert.deepEqual(c.errors, []);
  assert.equal(messageTrace(s).length, r.links.length);
  assert.match(toV8Builder(s), /p\.connect\(/);
  assert.match(contextText(s), /## Cables/);
});

test('checker catches a missing outlet and a missing box', () => {
  const s = full(recipes[2]);
  s.edges.push({ a: s.nodes[0].id, o: 5, b: s.nodes[1].id, i: 0, on: true });
  const m = toMaxpat(s);
  m.patcher.lines.push({ patchline: { source: ['obj-999', 0], destination: ['obj-1', 0] } });
  const c = checkPatch(s, m);
  assert.equal(c.ok, false);
  assert.ok(c.errors.some((e) => /no outlet 6/.test(e)));
  assert.ok(c.errors.some((e) => /missing box/.test(e)));
});

test('disabled nodes and cables are left out of the build', () => {
  const s = full(recipes[2]);
  s.nodes[2].on = false;
  const m = toMaxpat(s);
  assert.equal(m.patcher.boxes.length, 2);
  assert.equal(m.patcher.lines.length, 1);
});

test('commas in object text are escaped for Max', () => {
  const s = full(recipes.find((r) => r.name === 'Curve a value'));
  const expr = toMaxpat(s).patcher.boxes.find((b) => b.box.text?.startsWith('expr'));
  assert.equal(expr.box.text, 'expr pow($f1\\, 2.)');
});

test('OSC round trip', () => {
  const d = decode(encode('/xy', [0.25, 0.75, 3, 'hi']));
  assert.equal(d.address, '/xy');
  assert.deepEqual(d.args, [0.25, 0.75, 3, 'hi']);
  assert.throws(() => encode('xy', []));
});

test('v8 xy adapter clamps and orders right to left', () => {
  // Run the script the way Max does: plain script with globals, not a module.
  const out = [];
  const ctx = { outlet: (i, v) => out.push([i, v]), Number, Math };
  vm.runInNewContext(readFileSync(new URL('../src/max/xy_spike.js', import.meta.url), 'utf8'), ctx);
  assert.equal(ctx.inlets, 1); assert.equal(ctx.outlets, 2);
  ctx.xy(1.5, -2); ctx.xy(NaN, 0.5);
  assert.deepEqual(out, [[1, 0], [0, 1]]);
});

test('ports follow the object text', async () => {
  const { entryOf, refFromText, inletKind } = await import('../tools/lab/library.mjs');
  const n = (ref, syntax) => entryOf({ ref, syntax });
  assert.equal(n('unpack', 'unpack f f f').outputs.length, 3);
  assert.equal(n('pack', 'pack 0 0 0 0').inputs.length, 4);
  assert.equal(n('trigger', 't b b f').outputs.length, 3);
  assert.equal(n('trigger', 't b f').outputs[1].label, 'float (first)');
  assert.equal(n('route', 'route /xy').outputs.length, 2);
  assert.equal(n('select', 'sel 1 2 3').outputs.length, 4);
  assert.equal(n('select', 'sel 5').inputs.length, 2);
  assert.equal(n('gate', 'gate 3').outputs.length, 3);
  assert.equal(n('expr', 'expr $f1 * $f2 + $i3').inputs.length, 3);
  assert.equal(refFromText('t b f'), 'trigger');
  assert.equal(refFromText('metro 100'), 'metro');
  assert.equal(refFromText('nonsense'), undefined);
  const pak = n('pak', 'pak 0. 0.');
  assert.deepEqual(pak.inputs.map(inletKind), ['hot', 'hot']);
  assert.deepEqual(n('pack', 'pack 0 0').inputs.map(inletKind), ['hot', 'cold']);
  assert.equal(inletKind({ label: 'audio', domain: 'signal' }, 0), 'signal');
});

test('cable rules: bad, maybe, good, and their fixes', async () => {
  const { rateCable, suggestNext } = await import('../tools/lab/rules.mjs');
  const N = (id, ref, syntax) => ({ id, ref, syntax, name: ref, x: 0, y: 0, on: true });
  const sl = N(1, 'slider', 'slider'), sc = N(2, 'scale', 'scale 0 127 0. 1.'), nb = N(3, 'number', 'number'), me = N(4, 'metro', 'metro 250'), li = N(5, 'line~', 'line~'), fl = N(6, 'flonum', 'flonum'), tg = N(7, 'toggle', 'toggle');
  const st = { nodes: [sl, sc, nb, me, li, fl, tg], edges: [{ a: 1, o: 0, b: 2, i: 0 }, { a: 2, o: 0, b: 3, i: 0 }] };
  // audio into a number inlet: bad, with a converter offered
  const bad = rateCable(st, li, 0, fl, 0);
  assert.equal(bad.level, 'bad'); assert.equal(bad.fixes[0].insert.ref, 'snapshot~');
  // numbers into audio-only inlet: bad, line~ offered
  assert.equal(rateCable(st, fl, 0, N(8, '*~', '*~'), 0).fixes[0].insert.ref, 'line~');
  // decimals into a whole-number box: maybe, swap to flonum
  const trunc = rateCable(st, sc, 0, nb, 0, { existing: true });
  assert.equal(trunc.level, 'maybe'); assert.equal(trunc.fixes[0].swap.ref, 'flonum');
  // 0-1 into metro's interval: maybe, retext the upstream scale
  const ms = rateCable(st, nb, 0, me, 1);
  assert.equal(ms.level, 'maybe'); assert.equal(ms.fixes[0].retext.syntax, 'scale 0 127 1000 50');
  // toggle into metro's left inlet: good
  assert.equal(rateCable(st, tg, 0, me, 0).level, 'good');
  // same cable twice and self-cables are bad
  assert.equal(rateCable(st, sl, 0, sc, 0).level, 'bad');
  assert.equal(rateCable(st, sl, 0, sl, 0).level, 'bad');
  assert.ok(suggestNext(sl, 0).some((x) => x.ref === 'scale'));
});

test('every device builds clean and is a valid Lab patch', async () => {
  const { devices, recipeState, validState } = await import('../tools/lab/library.mjs');
  const { checkPatch } = await import('../tools/lab/patch.mjs');
  assert.ok(devices.length >= 6);
  for (const d of devices) {
    const s = { ...recipeState(d), notes: [], collection: [] };
    assert.ok(validState(s), d.name);
    const r = checkPatch(s);
    assert.deepEqual([r.errors, r.warnings], [[], []], d.name);
  }
});

test('interface frame exports as Max presentation mode', () => {
  const s = { nodes: [
    { id: 1, ref: 'live.dial', x: 20, y: 20, name: 'Level', syntax: 'live.dial', desc: '', on: true, p: [10, 12] },
    { id: 2, ref: 'v8ui', x: 120, y: 20, name: 'Panel', syntax: 'v8ui knob.js', desc: '', on: true, p: [70, 12] },
    { id: 3, ref: '*~', x: 20, y: 120, name: 'Gain', syntax: '*~', desc: '', on: true },
    { id: 4, ref: 'toggle', x: 200, y: 20, name: 'Hidden', syntax: 'toggle', desc: '', on: true, p: [0, 0], hideUI: true },
  ], edges: [], notes: [], collection: [], next: 5, face: { kind: 'live', w: 300, h: 169 } };
  assert.ok(validState(s));
  const m = toMaxpat(s).patcher, box = (id) => m.boxes.find((b) => b.box.id === 'obj-' + id).box;
  assert.equal(m.openinpresentation, 1); assert.equal(m.devicewidth, 300);
  assert.deepEqual(box(1).presentation_rect, [10, 12, 44, 48]);
  assert.equal(box(2).filename, 'knob.js'); assert.equal(box(2).presentation, 1);
  assert.equal(box(3).presentation, undefined); assert.equal(box(4).presentation, undefined);
  assert.deepEqual(checkPatch(s).errors, []);
  assert.equal(toMaxpat({ ...s, face: undefined }).patcher.openinpresentation, undefined);
});

test('pictslider is a real XY control with two outlets', () => {
  const s = { nodes: [
    { id: 1, ref: 'pictslider', x: 20, y: 20, name: 'XY', syntax: 'pictslider', desc: '', on: true, p: [8, 8] },
    { id: 2, ref: 'pack', x: 20, y: 160, name: 'Join', syntax: 'pack 0 0', desc: '', on: true },
  ], edges: [{ a: 1, o: 0, b: 2, i: 0 }, { a: 1, o: 1, b: 2, i: 1 }], notes: [], collection: [], next: 3, face: { kind: 'live', w: 300, h: 169 } };
  assert.ok(validState(s));
  const b = toMaxpat(s).patcher.boxes.find((x) => x.box.id === 'obj-1').box;
  assert.equal(b.maxclass, 'pictslider'); assert.equal(b.numoutlets, 2);
  assert.deepEqual(b.presentation_rect, [8, 8, 100, 100]);
  assert.deepEqual(checkPatch(s).errors, []);
});
