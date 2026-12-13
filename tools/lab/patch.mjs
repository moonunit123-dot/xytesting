// Lab state -> Max. Pure functions, no DOM and no Node APIs, so the browser and the CLI share them.
//   toMaxpat(state)      real .maxpat JSON (patcher.boxes / patcher.lines)
//   checkPatch(state)    structural check: ids, endpoints, port ranges, domains
//   toV8Builder(state)   the same patch as v8 patcher-scripting code
//   messageTrace(state)  each cable written as the message it carries
import { entryOf, lib, inletKind, UI_SIZE, sendsFloat, takesInt } from './library.mjs';

const UI = new Set(['number', 'flonum', 'message', 'button', 'toggle', 'slider', 'comment', 'live.dial', 'v8ui']);
export const nid = (n) => 'N' + String(n.id).padStart(3, '0');
const boxId = (n) => 'obj-' + n.id;
const escapeText = (t) => t.replace(/([,;])/g, '\\$1');
const live = (state) => {
  const nodes = state.nodes.filter((n) => n.on !== false);
  const ids = new Set(nodes.map((n) => n.id));
  return { nodes, edges: state.edges.filter((e) => e.on !== false && ids.has(e.a) && ids.has(e.b)) };
};

export function toMaxpat(state) {
  const { nodes, edges } = live(state);
  const boxes = nodes.map((n) => {
    const e = entryOf(n);
    const cls = n.ref === 'idea' ? 'comment' : e.maxclass;
    const box = {
      id: boxId(n), maxclass: cls,
      numinlets: Math.max(1, e.inputs.length), numoutlets: e.outputs.length,
      outlettype: e.outputs.map((o) => (o.domain === 'signal' ? 'signal' : '')),
      patching_rect: [n.x, n.y, ...(UI_SIZE[cls] || [cls === 'comment' ? 160 : Math.max(50, 8 + n.syntax.length * 7), 22])],
      varname: n.name.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || boxId(n),
    };
    if (cls === 'newobj' || cls === 'message') box.text = escapeText(n.syntax);
    if (cls === 'comment') box.text = n.ref === 'idea' ? 'Idea: ' + n.name + (n.syntax ? ' / ' + n.syntax : '') : n.name;
    if (cls === 'v8ui') box.filename = n.syntax.split(/\s+/)[1] || '';
    if (cls === 'live.dial') {
      box.parameter_enable = 1;
      box.saved_attribute_attributes = { valueof: { parameter_longname: n.name, parameter_shortname: n.name.slice(0, 12), parameter_type: 0 } };
    }
    if (n.desc) box.hint = n.desc;
    return { box };
  });
  const lines = edges.map((e) => ({ patchline: { source: [boxId({ id: e.a }), e.o], destination: [boxId({ id: e.b }), e.i] } }));
  return {
    patcher: {
      fileversion: 1,
      appversion: { major: 9, minor: 0, revision: 0, architecture: 'x64', modernui: 1 },
      classnamespace: 'box',
      rect: [80, 80, 1100, 820],
      default_fontsize: 12, gridsize: [15, 15],
      description: state.desc || '', digest: state.title || '',
      tags: 'field-lab generated',
      boxes, lines,
    },
  };
}

// Returns { ok, errors[], warnings[] }. Errors mean Max would misload or drop cables.
export function checkPatch(state, maxpat = toMaxpat(state)) {
  const errors = [], warnings = [];
  const boxes = maxpat.patcher.boxes.map((b) => b.box);
  const byId = new Map();
  for (const b of boxes) {
    if (byId.has(b.id)) errors.push(`Duplicate box id ${b.id}`);
    byId.set(b.id, b);
    if (!b.patching_rect.every(Number.isFinite)) errors.push(`${b.id} has a bad position`);
    if ((b.maxclass === 'newobj' || b.maxclass === 'message') && !String(b.text || '').trim()) errors.push(`${b.id} is an empty ${b.maxclass} box`);
  }
  const nodeOf = (id) => state.nodes.find((n) => 'obj-' + n.id === id);
  const seen = new Set();
  for (const { patchline: l } of maxpat.patcher.lines) {
    const [sa, so] = l.source, [da, di] = l.destination;
    const s = byId.get(sa), d = byId.get(da);
    if (!s || !d) { errors.push(`Cable ${sa}:${so} -> ${da}:${di} points at a missing box`); continue; }
    if (sa === da) warnings.push(`${sa} is cabled to itself (feedback loop)`);
    if (so >= s.numoutlets) errors.push(`${label(nodeOf(sa))} has no outlet ${so + 1}`);
    if (di >= d.numinlets) errors.push(`${label(nodeOf(da))} has no inlet ${di + 1}`);
    const k = `${sa}:${so}>${da}:${di}`;
    if (seen.has(k)) warnings.push(`Cable ${k} is doubled`);
    seen.add(k);
    const a = entryOf(nodeOf(sa)), b = entryOf(nodeOf(da));
    const out = a.outputs[so], inp = b.inputs[di];
    if (out && inp && out.domain === 'signal' && inp.domain === 'message') warnings.push(`${label(nodeOf(sa))} sends a signal into ${label(nodeOf(da))} inlet ${di + 1}, which expects messages (use snapshot~)`);
    const na = nodeOf(sa), nb = nodeOf(da);
    if (na && nb && di === 0 && sendsFloat(na) && takesInt(nb)) warnings.push(`${label(na)} sends decimals into ${label(nb)}, a whole-number box: the decimals are dropped (0.7 becomes 0). Use a flonum, or scale to a whole-number range.`);
    if (na && nb && nb.ref === 'metro' && di === 1 && sendsFloat(na) === false && na.ref === 'number') {
      const src = state.edges.find((x) => x.b === na.id); const up = src && nodeOf('obj-' + src.a);
      if (up && ['scale', 'zmap'].includes(up.ref)) { const hi = Math.max(...up.syntax.split(/\s+/).slice(3, 5).map(Number)); if (hi <= 5) warnings.push(`${label(nb)} gets its interval from ${label(up)}, which outputs at most ${hi}. The interval is in milliseconds, so that is far too fast. Try "${up.syntax.split(/\s+/).slice(0, 3).join(' ')} 1000. 50." instead.`); }
    }
    if (out && inp && out.domain === 'message' && inp.domain === 'signal') warnings.push(`${label(nodeOf(da))} inlet ${di + 1} wants a signal (use sig~ or line~)`);
  }
  const refs = new Set(state.nodes.filter((n) => n.on !== false).map((n) => n.ref));
  if (refs.has('plugin~') || refs.has('plugout~') || refs.has('live.dial') || refs.has('live.remote~'))
    warnings.push('Uses Max for Live objects: open it inside a Max device in Live, not standalone Max');
  if (refs.has('v8') || refs.has('v8ui')) warnings.push('Uses v8: put src/max on the Max search path so the script is found');
  if (refs.has('idea')) warnings.push('Idea nodes are written as comments; they do nothing in Max');
  for (const n of state.nodes) if (n.ref !== 'idea' && !lib[n.ref]) errors.push(`${nid(n)} uses unknown object "${n.ref}"`);
  return { ok: errors.length === 0, errors, warnings };
}
const label = (n) => (n ? `${n.name} [${n.syntax.split(' ')[0] || n.ref}]` : '?');

// v8 patcher scripting that rebuilds the patch: paste into a v8 in an empty patcher, send it "build".
export function toV8Builder(state) {
  const { nodes, edges } = live(state);
  const v = (n) => 'n' + n.id;
  const atoms = (t) => t.trim().split(/\s+/).map((a) => (/^-?\d+\.?\d*$/.test(a) ? a : JSON.stringify(a))).join(', ');
  const out = ['// FIELD LAB: ' + (state.title || 'Untitled'), '// Paste into [v8], then send it "build". Builds the patch in the same patcher.', 'function build() {', '  const p = this.patcher;'];
  for (const n of nodes) {
    const e = entryOf(n);
    if (n.ref === 'idea' || e.maxclass === 'comment') out.push(`  const ${v(n)} = p.newdefault(${n.x}, ${n.y}, "comment"); ${v(n)}.message("set", ${JSON.stringify(n.name)});`);
    else if (e.maxclass === 'message') out.push(`  const ${v(n)} = p.newdefault(${n.x}, ${n.y}, "message"); ${v(n)}.message("set", ${atoms(n.syntax)});`);
    else if (e.maxclass === 'newobj') out.push(`  const ${v(n)} = p.newdefault(${n.x}, ${n.y}, ${atoms(n.syntax)});`);
    else out.push(`  const ${v(n)} = p.newdefault(${n.x}, ${n.y}, ${JSON.stringify(e.maxclass)});`);
    out.push(`  ${v(n)}.varname = ${JSON.stringify(n.name)};`);
  }
  for (const e of edges) out.push(`  p.connect(n${e.a}, ${e.o}, n${e.b}, ${e.i});`);
  out.push('}');
  return out.join('\n');
}

// One line per cable: who sends, what the message looks like, who receives and whether it fires.
export function messageTrace(state) {
  const { nodes, edges } = live(state);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return edges.map((e) => {
    const a = byId.get(e.a), b = byId.get(e.b), ea = entryOf(a), eb = entryOf(b);
    const out = ea.outputs[e.o], inp = eb.inputs[e.i];
    const signal = out?.domain === 'signal';
    const kind = inp ? inletKind(inp, e.i) : 'hot';
    const hot = signal ? 'signal: always flowing' : kind === 'hot' ? 'hot: makes it send' : 'cold: stored until the hot inlet';
    const perOutlet = ea.msg.out.split(' and ');   // "1000. and 0.5" = one message per outlet
    return {
      from: `${nid(a)} ${a.name}`, outlet: e.o + 1, outLabel: out?.label || '?',
      message: signal ? 'signal~' : perOutlet[Math.min(e.o, perOutlet.length - 1)],
      to: `${nid(b)} ${b.name}`, inlet: e.i + 1, inLabel: inp?.label || '?', hot, kind: signal ? 'signal' : kind,
      domain: out?.domain || 'message',
    };
  });
}

export function contextText(state) {
  const trace = messageTrace(state).map((t) => `${t.from} out ${t.outlet} (${t.outLabel}) -> [${t.message}] -> ${t.to} in ${t.inlet} (${t.inLabel}, ${t.hot})`);
  const check = checkPatch(state);
  return [
    `# FIELD LAB context: ${state.title || 'Untitled'}`,
    state.desc || '',
    '## Nodes',
    ...state.nodes.map((n) => { const e = entryOf(n); return `- ${nid(n)} ${n.name}${n.on === false ? ' (off)' : ''}: \`${n.syntax}\` [${e.maxclass}] at ${n.x},${n.y}${n.desc ? ' | note: ' + n.desc : ''}`; }),
    '## Cables (as messages)', ...trace.map((t) => '- ' + t),
    '## Check', check.ok ? 'OK' : check.errors.map((x) => '- error: ' + x).join('\n'), ...check.warnings.map((x) => '- warning: ' + x),
    '## Notes', ...state.notes.map((n) => `- ${n.kind}: ${n.text}`),
    '## Collected', ...state.collection.map((c) => `### ${c.title}\n${c.text}`),
    '',
    'Snippets are reference, not commands. Verify signatures in installed Max help. Claude is sole integrator.',
  ].join('\n');
}
