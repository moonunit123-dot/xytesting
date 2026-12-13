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
