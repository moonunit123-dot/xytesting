// FIELD LAB browser app. State lives in sessions/lab-state.json via the local server,
// so Claude Code can read and edit the same patch; the page reloads when the file changes on disk.
import { entries, lib, recipes, recipeState, entryOf, validState } from './library.mjs';
import { toMaxpat, toV8Builder, messageTrace, nid } from './patch.mjs';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const a = document.createElement(tag); if (cls) a.className = cls; if (text !== undefined) a.textContent = text; return a; };
const btn = (text, fn, cls) => { const b = el('button', cls, text); b.onclick = fn; return b; };
const NS = 'http://www.w3.org/2000/svg';
const UI = new Set(['number', 'flonum', 'message', 'button', 'toggle', 'slider', 'live.dial', 'v8ui']);

let state = { nodes: [], edges: [], notes: [], collection: [], next: 1, title: 'Untitled', desc: '' };
let sel = null;          // {type:'node', id} | {type:'edge', k} | {type:'ref', id}
let armed = null;        // {a, o} outlet waiting for an inlet
let tab = 'patch', tr = 'msg';

// ---------- geometry (shared by boxes and wires) ----------
const label = (n) => (n.ref === 'idea' ? n.name : n.syntax || entryOf(n).maxclass);
const measure = document.createElement('canvas').getContext('2d');
measure.font = '12px ' + getComputedStyle(document.documentElement).getPropertyValue('--mono');
const W = (n) => Math.max(60, Math.ceil(20 + measure.measureText(label(n)).width));
const portX = (n, j, count) => n.x + (count <= 1 ? 0 : (j * (W(n) - 10)) / (count - 1));
const node = (id) => state.nodes.find((n) => n.id === id);

// ---------- sync with the server ----------
let saveTimer, lastPut = Promise.resolve();
function save() {
  clearTimeout(saveTimer);
  setFile('Saving…');
  saveTimer = setTimeout(() => { lastPut = put(); }, 250);
}
async function put() {
  try {
    const r = await fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state) });
    if (!r.ok) throw new Error((await r.json()).error);
    setFile('Saved to lab-state.json', 'on');
  } catch (e) { setFile('Not saved: ' + e.message, 'bad'); }
}
async function flush() { clearTimeout(saveTimer); lastPut = put(); await lastPut; }
function setFile(text, dot) { $('fileState').textContent = text; $('dotFile').className = 'dot' + (dot ? ' ' + dot : ''); }

async function pull(note) {
  const r = await fetch('/api/state', { cache: 'no-store' });
  if (r.status === 404) return false;
  const s = await r.json();
  if (!validState(s)) { setFile('lab-state.json failed validation', 'bad'); return true; }
  state = s;
  if (sel?.type === 'node' && !node(sel.id)) sel = null;
  if (sel?.type === 'edge' && !state.edges[sel.k]) sel = null;
  renderAll();
  if (note) { setFile(note, 'on'); status('The patch changed on disk (probably Claude). Reloaded.'); }
  return true;
}

function connectEvents() {
  const es = new EventSource('/api/events');
  es.addEventListener('hello', () => setFile('Saved to lab-state.json', 'on'));
  es.addEventListener('state', () => pull('Updated from disk'));
  es.addEventListener('max', (ev) => fromMax(JSON.parse(ev.data)));
  es.addEventListener('osc', (ev) => {
    const d = JSON.parse(ev.data), ago = d.lastFromMax ? (Date.now() - d.lastFromMax) / 1000 : Infinity;
    $('dotMax').className = 'dot' + (ago < 5 ? ' on' : '');
    $('maxState').textContent = ago === Infinity ? 'Max not heard' : ago < 5 ? 'Max connected' : `Max heard ${Math.round(ago)} s ago`;
  });
  es.addEventListener('error', (ev) => { if (ev.data) status(JSON.parse(ev.data).message); });
  es.onerror = () => setFile('Server not running: npm run lab', 'bad');
}

// ---------- patch editing ----------
function add(ref, x, y, name, syntax) {
  const e = lib[ref];
  const n = { id: state.next++, ref, x, y, name: name || e?.name || 'New idea', syntax: syntax ?? e?.syntax ?? '', desc: '', on: true };
  state.nodes.push(n);
  return n;
}
function insert(ref) {
  const k = state.nodes.length;
  const n = add(ref, 30 + (k % 4) * 225, 30 + (Math.floor(k / 4) % 6) * 105);
  sel = { type: 'node', id: n.id };
  switchTab('patch'); save(); status('Added ' + nid(n) + ' ' + n.name);
}
function loadRecipe(i) {
  const r = recipeState(recipes[i], 1);
  Object.assign(state, r);
  sel = { type: 'node', id: state.nodes[0].id }; armed = null;
  save(); renderAll();
}
function removeSelected() {
  if (sel?.type === 'edge') state.edges.splice(sel.k, 1);
  else if (sel?.type === 'node') { state.nodes = state.nodes.filter((n) => n.id !== sel.id); state.edges = state.edges.filter((e) => e.a !== sel.id && e.b !== sel.id); }
  else return;
  sel = null; armed = null; save(); renderAll();
}
const compat = (a, b) => a.domain === 'concept' || b.domain === 'concept' || b.domain === 'mixed' || a.domain === b.domain;
function wireTo(n, i) {
  if (!armed) { status('Pick an outlet first (a bottom tab).'); return; }
  const a = node(armed.a), out = entryOf(a).outputs[armed.o], inp = entryOf(n).inputs[i];
  if (a.id === n.id) { status('Pick a different box.'); return; }
  if (!compat(out, inp)) { status(out.domain === 'signal' ? 'That inlet takes messages, not signal. Go through snapshot~ first.' : 'That inlet wants a signal. Go through sig~ or line~ first.'); return; }
  if (!state.edges.some((e) => e.a === a.id && e.o === armed.o && e.b === n.id && e.i === i)) state.edges.push({ a: a.id, o: armed.o, b: n.id, i, on: true });
  sel = { type: 'edge', k: state.edges.findIndex((e) => e.a === a.id && e.o === armed.o && e.b === n.id && e.i === i) };
  armed = null; save(); renderAll(); status('Cabled. The inspector shows what it carries.');
}
function status(s) { $('status').textContent = s; }

// ---------- canvas ----------
function renderCanvas() {
  const holder = $('nodes'); holder.replaceChildren();
  for (const n of state.nodes) {
    const e = entryOf(n), w = W(n);
    const a = el('div', 'node' + (sel?.type === 'node' && sel.id === n.id ? ' sel' : '') + (n.on === false ? ' off' : ''));
    a.style.left = n.x + 'px'; a.style.top = n.y + 'px';
    a.append(el('div', 'name', nid(n) + '  ' + n.name));
    const box = el('div', 'box' + (n.ref === 'idea' ? ' idea' : UI.has(e.maxclass) ? ' ui' : ''), label(n));
    box.style.width = w + 'px';
    box.title = `${n.name}\n${e.meaning}`;
    for (const [side, ps] of [['in', e.inputs], ['out', e.outputs]]) ps.forEach((pp, j) => {
      const b = el('button', `port ${side}` + (pp.domain === 'signal' ? ' sig' : '') + (side === 'out' && armed?.a === n.id && armed.o === j ? ' armed' : ''));
      b.style.left = (portX(n, j, ps.length) - n.x - 1) + 'px';
      b.title = `${side === 'in' ? 'Inlet' : 'Outlet'} ${j + 1}: ${pp.label}${pp.domain !== 'message' ? ' (' + pp.domain + ')' : ''}`;
      b.setAttribute('aria-label', b.title);
      b.onpointerdown = (ev) => ev.stopPropagation();
      b.onclick = (ev) => { ev.stopPropagation(); if (side === 'in') wireTo(n, j); else { armed = { a: n.id, o: j }; renderCanvas(); status(`Now click an inlet for "${pp.label}". Esc cancels.`); } };
      box.append(b);
    });
    box.onpointerdown = (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault(); box.setPointerCapture(ev.pointerId);
      const sx = ev.clientX, sy = ev.clientY, ox = n.x, oy = n.y; let moved = false;
      box.onpointermove = (v) => {
        const dx = v.clientX - sx, dy = v.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        moved = true;
        n.x = Math.max(5, Math.min(1200 - w - 5, Math.round((ox + dx) / 5) * 5));
        n.y = Math.max(5, Math.min(860, Math.round((oy + dy) / 5) * 5));
        a.style.left = n.x + 'px'; a.style.top = n.y + 'px'; drawWires();
      };
      box.onpointerup = box.onpointercancel = () => {
        box.onpointermove = null;
        if (moved) save();
        sel = { type: 'node', id: n.id }; renderCanvas(); renderInspector();
      };
    };
    a.append(box);
    holder.append(a);
  }
  drawWires();
}
function drawWires() {
  const svg = $('wires'); svg.replaceChildren();
  state.edges.forEach((e, k) => {
    const a = node(e.a), b = node(e.b); if (!a || !b) return;
    const ea = entryOf(a), eb = entryOf(b), out = ea.outputs[e.o]; if (!out || !eb.inputs[e.i]) return;
    const x = portX(a, e.o, ea.outputs.length) + 5, y = a.y + 38, X = portX(b, e.i, eb.inputs.length) + 5, Y = b.y + 16;
    const dy = Math.max(20, Math.abs(Y - y) * 0.4), d = `M${x} ${y} C${x} ${y + dy} ${X} ${Y - dy} ${X} ${Y}`;
    const on = e.on !== false && a.on !== false && b.on !== false, chosen = sel?.type === 'edge' && sel.k === k;
    const path = (stroke, width, dash) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', width); if (dash) p.setAttribute('stroke-dasharray', dash); svg.append(p); return p; };
    const col = chosen ? '#C8401A' : on ? '#1C1B19' : '#8C877D';
    if (out.domain === 'signal') { path(col, 3.5, on ? null : '3 4'); if (on) path('#FBFAF6', 1.2, '4 3'); }
    else path(col, chosen ? 2 : 1.25, on ? null : '3 4');
    const hit = path('transparent', 12); hit.style.cursor = 'pointer';
    hit.onclick = (ev) => { ev.stopPropagation(); sel = { type: 'edge', k }; armed = null; renderCanvas(); renderInspector(); };
  });
}

// ---------- inspector: Max / Script / Message ----------
const portsText = (ps) => ps.length ? ps.map((p, i) => `${i + 1} ${p.label}${p.domain === 'signal' ? ' ~' : ''}`).join(' · ') : 'none';
function lane(tag, ...content) { const l = el('div', 'lane'); const c = el('div'); c.append(...content); l.append(el('div', 'tag', tag), c); return l; }
function flow(a, mid, b) { const f = el('div', 'flow'); f.append(el('code', '', a), el('span', 'arrow', '→'), el('span', '', mid), el('span', 'arrow', '→'), el('code', '', b)); return f; }
function field(label, value, onchange, multi) {
  const wrap = document.createDocumentFragment(), i = el(multi ? 'textarea' : 'input');
  if (!multi) i.type = 'text';
  i.value = value; i.onchange = () => onchange(i.value);
  wrap.append(el('label', '', label), i); return wrap;
}

function renderInspector() {
  const lanes = $('lanes'), details = $('details'); lanes.replaceChildren(); details.replaceChildren();
  if (sel?.type === 'edge' && state.edges[sel.k]) return inspectEdge(state.edges[sel.k], lanes, details);
  const n = sel?.type === 'node' ? node(sel.id) : null;
  const e = n ? entryOf(n) : lib[sel?.id] || lib.pack;
  const text = n ? n.syntax : e.syntax;
  $('kind').textContent = (n ? nid(n) + ' · ' : 'Handbook · ') + e.cat + ' · ' + (e.maxclass === 'newobj' ? 'object box' : e.maxclass);
  $('iname').textContent = n ? n.name : e.name;
  $('meaning').textContent = e.meaning;

  const box = el('span', 'maxbox', n?.ref === 'idea' ? n.name : text);
  const ports = el('div', 'ports'); ports.append(el('div', '', 'Inlets  ' + portsText(e.inputs)), el('div', '', 'Outlets  ' + portsText(e.outputs)));
  lanes.append(lane('Max', box, ports), lane('Script', el('pre', '', e.js)), lane('Message', flow(e.msg.in, e.id === 'idea' ? 'idea' : e.syntax.split(' ')[0], e.msg.out)));

  const dl = el('dl'); dl.append(el('dt', '', 'Arguments'), el('dd', '', e.args)); details.append(dl);
  if (e.related.length) { const c = el('div', 'chips'); for (const r of e.related) if (lib[r]) c.append(btn(r, () => { sel = { type: 'ref', id: r }; renderInspector(); renderCards(); })); details.append(el('label', '', 'Goes well with'), c); }

  const actions = el('div', 'bar'); actions.style.marginTop = '14px';
  if (n) {
    details.append(field('Name', n.name, (v) => { n.name = v; save(); renderAll(); }), field(n.ref === 'idea' ? 'Idea text' : 'Object text (as typed in Max)', n.syntax, (v) => { n.syntax = v; save(); renderAll(); }), field('Notes', n.desc, (v) => { n.desc = v; save(); }, true));
    const on = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = n.on !== false; cb.onchange = () => { n.on = cb.checked; save(); renderAll(); };
    on.append(cb, ' Include in build'); on.style.color = 'var(--ink)'; details.append(on);
    actions.append(btn('Collect', () => collect(n.name, ticket(e, n))), btn('Copy', () => slice('Copy ' + nid(n), ticket(e, n))), el('span', 'grow'), btn('Delete', removeSelected, 'quiet'));
  } else {
    actions.append(btn('Add to patch', () => insert(e.id)), btn('Collect', () => collect(e.name, ticket(e))), btn('Copy', () => slice('Copy ' + e.name, ticket(e))));
  }
  details.append(actions);
}

function inspectEdge(edge, lanes, details) {
  const a = node(edge.a), b = node(edge.b), ea = entryOf(a), eb = entryOf(b), out = ea.outputs[edge.o], inp = eb.inputs[edge.i];
  const signal = out.domain === 'signal';
  $('kind').textContent = 'Cable · ' + (signal ? 'signal' : 'message');
  $('iname').textContent = `${nid(a)} → ${nid(b)}`;
  $('meaning').textContent = signal
    ? `A continuous audio-rate signal from ${a.name} into ${b.name}. Nothing to "send": it flows every sample.`
    : `${a.name} sends "${out.label}" into ${b.name}'s inlet ${edge.i + 1} (${inp.label}). ${edge.i === 0 ? 'Left inlets are hot: this makes it fire.' : 'Right inlets are usually cold: this is stored until the left inlet fires.'}`;
  const maxl = el('div', 'flow'); maxl.append(el('span', 'maxbox', label(a)), el('span', 'arrow', `out ${edge.o + 1} → in ${edge.i + 1}`), el('span', 'maxbox', label(b)));
  lanes.append(
    lane('Max', maxl),
    lane('Script', el('pre', '', `// build it\np.connect(n${a.id}, ${edge.o}, n${b.id}, ${edge.i});\n// inside a v8 at ${nid(a)}, this cable is\noutlet(${edge.o}, ${signal ? '/* signals stay in MSP */' : JSON.stringify(ea.msg.out.split(' then ')[0])});`)),
    lane('Message', flow(signal ? 'signal~' : ea.msg.out, 'cable', `${inp.label}${edge.i === 0 ? ' (hot)' : ' (cold)'}`)),
  );
  const actions = el('div', 'bar'); actions.style.marginTop = '14px';
  actions.append(btn(edge.on === false ? 'Turn on' : 'Turn off', () => { edge.on = edge.on === false; save(); renderAll(); }), el('span', 'grow'), btn('Delete', removeSelected, 'quiet'));
  details.append(actions);
}

const ticket = (e, n) => [n ? `${nid(n)} ${n.name}` : e.name, `Max: [${n ? n.syntax : e.syntax}] (${e.maxclass})`, `Inlets: ${portsText(e.inputs)}`, `Outlets: ${portsText(e.outputs)}`, `Message: ${e.msg.in} -> ${e.msg.out}`, `Script: ${e.js}`, `Meaning: ${e.meaning}`, `Arguments: ${e.args}`, n?.desc ? 'Note: ' + n.desc : ''].filter(Boolean).join('\n');

// ---------- translation panel ----------
function renderTranslate() {
  document.querySelectorAll('[data-tr]').forEach((b) => b.classList.toggle('on', b.dataset.tr === tr));
  const body = $('trBody'); body.replaceChildren();
  if (tr === 'msg') {
    $('trNote').textContent = 'Every cable as the message it carries. Hot inlets fire the box; cold ones only store.';
    const t = el('table', 'trace');
    for (const m of messageTrace(state)) {
      const r = el('tr');
      r.append(el('td', '', `${m.from} · out ${m.outlet}`), el('td', 'msg' + (m.domain === 'signal' ? ' sig' : ''), m.message), el('td', m.inlet === 1 || m.domain === 'signal' ? '' : 'cold', `${m.to} · in ${m.inlet} ${m.inLabel} (${m.hot})`));
      t.append(r);
    }
    if (!t.children.length) body.append(el('p', 'muted', 'No cables yet.')); else body.append(t);
  } else if (tr === 'max') {
    $('trNote').textContent = 'The .maxpat that Build writes. Max reads boxes and lines; it recalculates port counts itself on load.';
    body.append(el('pre', '', JSON.stringify(toMaxpat(state), null, 2)));
  } else {
    $('trNote').textContent = 'The same patch as v8 patcher scripting. Paste into a [v8] in an empty patcher and send it "build".';
    body.append(el('pre', '', toV8Builder(state)));
  }
}
const trText = () => tr === 'max' ? JSON.stringify(toMaxpat(state), null, 2) : tr === 'js' ? toV8Builder(state) : messageTrace(state).map((m) => `${m.from} out ${m.outlet} -> ${m.message} -> ${m.to} in ${m.inlet} (${m.hot})`).join('\n');

// ---------- build ----------
async function build() {
  await flush();
  const rep = $('report'); rep.replaceChildren(el('span', 'muted', 'Building…'));
  try {
    const r = await (await fetch('/api/build', { method: 'POST' })).json();
    rep.replaceChildren();
    if (r.error) throw new Error(r.error);
    rep.append(el('div', r.ok ? 'ok' : 'err', r.written ? 'Wrote ' + r.file : 'Not written: fix the errors below.'));
    for (const x of r.errors) rep.append(el('div', 'err', x));
    for (const x of r.warnings) rep.append(el('div', 'warn', x));
  } catch (e) { rep.replaceChildren(el('div', 'err', 'Build failed: ' + e.message)); }
}

// ---------- Max link (OSC through the server) ----------
let padPending = null, padBusy = false;
function sendXY(x, y) {
  padPending = [x, y];
  if (padBusy) return;
  padBusy = true;
  requestAnimationFrame(async () => {   // at most one send per frame (~60 Hz)
    const [px, py] = padPending; padPending = null;
    try { await fetch('/api/osc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: '/xy', args: [px, py] }) }); } catch {}
    padBusy = false;
    if (padPending) sendXY(...padPending);
  });
}
function setupPad() {
  const pad = $('pad'), you = $('you');
  const at = (ev) => { const r = pad.getBoundingClientRect(); const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, 1 - (ev.clientY - r.top) / r.height)); return [+x.toFixed(4), +y.toFixed(4)]; };
  const move = (ev) => { const [x, y] = at(ev); you.style.left = x * 100 + '%'; you.style.top = (1 - y) * 100 + '%'; $('padOut').textContent = `sent /xy ${x.toFixed(3)} ${y.toFixed(3)}`; sendXY(x, y); };
  pad.onpointerdown = (ev) => { pad.setPointerCapture(ev.pointerId); move(ev); pad.onpointermove = move; };
  pad.onpointerup = pad.onpointercancel = () => { pad.onpointermove = null; };
  you.style.left = '50%'; you.style.top = '50%';
}
const maxLines = [];
function fromMax(m) {
  if (m.address === '/xy/out' && m.args.length >= 2) {
    const [x, y] = m.args, echo = $('echo');
    echo.hidden = false; echo.style.left = x * 100 + '%'; echo.style.top = (1 - y) * 100 + '%';
    $('padBack').textContent = `back ${(+x).toFixed(3)} ${(+y).toFixed(3)}`;
    return;
  }
  maxLines.unshift(`${new Date(m.t).toLocaleTimeString('en-AU')}  ${m.address} ${m.args.join(' ')}`);
  maxLines.length = Math.min(maxLines.length, 40);
  $('maxLog').replaceChildren(...maxLines.map((l) => el('div', '', l)));
}

// ---------- notes & collection ----------
function renderNotes() {
  const a = $('notes'); a.replaceChildren();
  [...state.notes].reverse().forEach((n) => {
    const i = state.notes.indexOf(n), d = el('div', 'note' + (n.kind === 'Claude' ? ' claude' : ''));
    const who = el('div', 'who'); who.append(el('span', '', n.kind === 'Claude' ? 'Claude' : n.kind), el('span', 'grow'), btn('Remove', () => { state.notes.splice(i, 1); save(); renderNotes(); }, 'quiet'));
    d.append(who, el('div', '', n.text)); a.append(d);
  });
  const c = $('collected'); c.replaceChildren();
  if (state.collection.length) {
    c.append(el('label', '', `Collected (${state.collection.length})`));
    state.collection.forEach((n, i) => { const d = el('div', 'note'); const who = el('div', 'who'); who.append(el('span', '', n.title), el('span', 'grow'), btn('Copy', () => slice(n.title, n.text), 'quiet'), btn('Remove', () => { state.collection.splice(i, 1); save(); renderNotes(); }, 'quiet')); d.append(who); c.append(d); });
  }
}
function collect(title, text) { state.collection.push({ title, text }); save(); renderNotes(); status('Collected ' + title + '. Claude can see it in lab-context.md.'); }

// ---------- handbook ----------
function renderCards() {
  const q = $('search').value.toLowerCase(), cat = $('category').value, a = $('cards'); a.replaceChildren();
  for (const e of entries.filter((e) => (cat === 'All' || e.cat === cat) && JSON.stringify(e).toLowerCase().includes(q))) {
    const c = el('div', 'card' + (sel?.type === 'ref' && sel.id === e.id ? ' on' : ''));
    c.append(el('span', 'maxbox', e.syntax), el('p', '', e.name + '. ' + e.meaning), flow(e.msg.in, '', e.msg.out));
    c.querySelector('.flow').children[2].remove(); c.querySelector('.flow').children[2].remove();
    c.onclick = () => { sel = { type: 'ref', id: e.id }; renderCards(); renderInspector(); };
    a.append(c);
  }
  if (!a.children.length) a.append(el('p', 'muted', 'Nothing matches.'));
}

// ---------- misc ----------
let pendingCopy = null;
function slice(title, text) { pendingCopy = true; $('confirmTitle').textContent = title; $('slice').value = text; $('confirm').showModal(); }
function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })), a = el('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function switchTab(t) {
  tab = t; $('patchView').hidden = t !== 'patch'; $('bookView').hidden = t !== 'book';
  $('tabPatch').classList.toggle('on', t === 'patch'); $('tabBook').classList.toggle('on', t === 'book');
  if (t === 'book') { if (sel?.type === 'node') sel = { type: 'ref', id: node(sel.id)?.ref || 'pack' }; renderCards(); }
  renderAll();
}
function renderAll() {
  $('title').textContent = state.title || 'Untitled';
  $('desc').textContent = state.desc || '';
  renderCanvas(); renderInspector(); renderTranslate(); renderNotes();
}

for (const [id, values] of [['recipes', recipes.map((r, i) => [i, r.name])], ['addSelect', entries.map((e) => [e.id, e.syntax + '  ·  ' + e.name])], ['category', ['All', ...new Set(entries.map((e) => e.cat))].map((c) => [c, c])]])
  for (const [v, t] of values) { const o = el('option', '', t); o.value = v; $(id).append(o); }

$('tabPatch').onclick = () => switchTab('patch');
$('tabBook').onclick = () => switchTab('book');
$('search').oninput = renderCards; $('category').onchange = renderCards;
$('load').onclick = () => { if (!state.nodes.length || confirm('Replace the patch? Notes stay.')) loadRecipe(+$('recipes').value); };
$('blank').onclick = () => { if (state.nodes.length && !confirm('Clear the patch? Notes stay.')) return; Object.assign(state, { nodes: [], edges: [], title: 'Untitled', desc: '' }); sel = null; armed = null; save(); renderAll(); };
$('add').onclick = () => insert($('addSelect').value);
$('idea').onclick = () => { const n = add('idea', 40, 40, 'New idea', ''); sel = { type: 'node', id: n.id }; save(); renderAll(); };
$('build').onclick = build;
document.querySelectorAll('[data-tr]').forEach((b) => (b.onclick = () => { tr = b.dataset.tr; renderTranslate(); }));
$('copyTr').onclick = () => slice('Copy ' + { msg: 'messages', max: 'Max patch', js: 'v8 script' }[tr], trText());
$('canvas').onclick = (ev) => { if (ev.target === $('canvas') || ev.target === $('wires')) { armed = null; sel = null; renderCanvas(); renderInspector(); } };
$('yes').onclick = async () => { const t = $('slice').value; try { await navigator.clipboard.writeText(t); $('confirm').close(); } catch { $('slice').select(); $('confirmTitle').textContent = 'Clipboard blocked: press ⌘C'; } };
$('no').onclick = () => $('confirm').close();
$('commitNote').onclick = () => { const t = $('draft').value.trim(); if (!t) return; state.notes.push({ kind: $('noteKind').value, text: t }); $('draft').value = ''; save(); renderNotes(); };
$('backup').onclick = () => download('field-lab-backup.json', JSON.stringify(state, null, 2), 'application/json');
$('import').onclick = () => $('file').click();
$('file').onchange = async () => { try { const s = JSON.parse(await $('file').files[0].text()); if (!validState(s)) throw Error('not a Field lab backup'); if (confirm('Replace everything with this backup?')) { state = s; sel = null; save(); renderAll(); } } catch (e) { alert('Could not import: ' + e.message); } $('file').value = ''; };
document.addEventListener('keydown', (ev) => {
  if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || $('confirm').open) return;
  if (ev.key === 'Escape') { armed = null; renderCanvas(); status('Cancelled.'); }
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && (sel?.type === 'node' || sel?.type === 'edge')) { ev.preventDefault(); removeSelected(); }
});

setupPad();
connectEvents();
if (!(await pull())) { loadRecipe(0); await flush(); }
renderAll();
