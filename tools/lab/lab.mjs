// FIELD LAB browser app. State lives in sessions/lab-state.json via the local server,
// so Claude Code can read and edit the same patch; the page reloads when the file changes on disk.
import { entries, lib, recipes, recipeState, entryOf, validState, refFromText, inletKind, UI_SIZE } from './library.mjs';
import { toMaxpat, toV8Builder, messageTrace, checkPatch, nid } from './patch.mjs';
import { rateCable, suggestNext } from './rules.mjs';
const LEVEL = { good: '#3F7A4A', maybe: '#B07A12', bad: '#B3261E' };

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const a = document.createElement(tag); if (cls) a.className = cls; if (text !== undefined) a.textContent = text; return a; };
const btn = (text, fn, cls) => { const b = el('button', cls, text); b.onclick = fn; return b; };
const NS = 'http://www.w3.org/2000/svg';
const CW = 1200, CH = 900;   // canvas size in patch pixels

let state = { nodes: [], edges: [], notes: [], collection: [], next: 1, title: 'Untitled', desc: '' };
let sel = null;          // {type:'node', id} | {type:'edge', k} | {type:'ref', id}
let armed = null;        // {a, o} outlet waiting for an inlet
let tab = 'patch', tr = 'msg';
let zoom = +(localStorage.getItem('field-lab-zoom') || 1);

// ---------- geometry (shared by boxes and wires) ----------
const label = (n) => (n.ref === 'idea' ? n.name : n.syntax || entryOf(n).maxclass);
const measure = document.createElement('canvas').getContext('2d');
measure.font = '12px ' + getComputedStyle(document.documentElement).getPropertyValue('--mono');
const cls = (n) => (n.ref === 'idea' ? 'idea' : entryOf(n).maxclass);
const W = (n) => UI_SIZE[cls(n)]?.[0] ?? Math.max(cls(n) === 'comment' ? 40 : 60, Math.ceil(20 + measure.measureText(label(n)).width));
const H = (n) => UI_SIZE[cls(n)]?.[1] ?? 22;

// ---------- faces: UI objects drawn the way Max shows them ----------
// Sample values come from the library's message example, so each face shows something typical.
const svgEl = (w, h, inner) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.innerHTML = inner; return s; };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function face(c, text, name, sample) {
  const f = el('div', 'face face-' + c.replace('.', '-'));
  const [w, h] = UI_SIZE[c] || [0, 0];
  const INK = '#1C1B19', MID = '#8C877D';
  if (c === 'toggle') f.append(svgEl(w, h, `<path d="M6 6L18 18M18 6L6 18" stroke="${MID}" stroke-width="1.5"/>`));
  else if (c === 'button') f.append(svgEl(w, h, `<circle cx="12" cy="12" r="7.5" fill="none" stroke="${INK}" stroke-width="1.5"/>`));
  else if (c === 'slider') f.append(svgEl(w, h, `<rect x="7" y="4" width="6" height="${h - 8}" fill="none" stroke="${MID}"/><rect x="7" y="${h * 0.5}" width="6" height="${h * 0.5 - 4}" fill="${INK}"/><rect x="2" y="${h * 0.5 - 2}" width="16" height="4" fill="${INK}"/>`));
  else if (c === 'number' || c === 'flonum') { f.append(el('span', 'tri', '▸'), el('span', '', sample || (c === 'flonum' ? '0.' : '0'))); }
  else if (c === 'live.dial') {
    const r = 12, cx = 22, cy = 25, a0 = 0.75 * Math.PI, a1 = 2.25 * Math.PI, v = a0 + (a1 - a0) * 0.4;
    const pt = (a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    f.append(svgEl(w, h, `<text x="22" y="8" text-anchor="middle" font-size="7.5" fill="${INK}" font-family="sans-serif">${esc((name || 'dial').slice(0, 10))}</text>`
      + `<path d="M${pt(a0)} A${r} ${r} 0 1 1 ${pt(a1)}" fill="none" stroke="#D9D4C9" stroke-width="3"/>`
      + `<path d="M${pt(a0)} A${r} ${r} 0 0 1 ${pt(v)}" fill="none" stroke="${INK}" stroke-width="3"/>`
      + `<line x1="${cx}" y1="${cy}" x2="${pt(v).split(' ')[0]}" y2="${pt(v).split(' ')[1]}" stroke="${INK}" stroke-width="1.5"/>`
      + `<text x="22" y="46" text-anchor="middle" font-size="7.5" fill="${INK}" font-family="monospace">${esc(sample || '0.')}</text>`));
  }
  else if (c === 'v8ui') f.append(svgEl(w, h, `<rect x="6" y="6" width="${w - 12}" height="${h - 12}" fill="none" stroke="${MID}" stroke-dasharray="3 3"/><text x="${w / 2}" y="${h / 2 + 3}" text-anchor="middle" font-size="9" fill="${MID}" font-family="monospace">v8ui</text>`));
  else f.textContent = text;
  return f;
}
const sampleOf = (e) => String(e.msg.out).split(' and ')[0].split(' ')[0];
// A small standalone face for the inspector and handbook (no ports).
function faceFor(e, text, name) {
  const c = e.maxclass, b = el('span', 'maxbox ' + (UI_SIZE[c] ? 'uibox' : c === 'message' ? 'msgbox' : c === 'comment' ? 'cmtbox' : ''));
  if (UI_SIZE[c]) { b.style.width = UI_SIZE[c][0] + 'px'; b.style.height = UI_SIZE[c][1] + 'px'; }
  b.append(face(c, text, name, sampleOf(e)));
  return b;
}
const portX = (n, j, count) => n.x + (count <= 1 ? 0 : (j * (W(n) - 10)) / (count - 1));
const node = (id) => state.nodes.find((n) => n.id === id);

// ---------- undo ----------
const undoStack = [], redoStack = [];
let snapshot = '';
function remember() {                       // call after every change, before saving
  const now = JSON.stringify(state);
  if (snapshot && now !== snapshot) { undoStack.push(snapshot); if (undoStack.length > 100) undoStack.shift(); redoStack.length = 0; }
  snapshot = now;
}
function undo(stack, other, word) {
  if (!stack.length) { status(`Nothing to ${word}.`); return; }
  other.push(JSON.stringify(state));
  state = JSON.parse(stack.pop()); snapshot = JSON.stringify(state);
  if (sel?.type === 'node' && !node(sel.id)) sel = null;
  if (sel?.type === 'edge' && !state.edges[sel.k]) sel = null;
  armed = null; push(); renderAll(); status(word === 'undo' ? 'Undone.' : 'Redone.');
}

// ---------- sync with the server ----------
let saveTimer;
function save() { remember(); push(); if ($('check')) renderCheck(); }
function push() { clearTimeout(saveTimer); setFile('Saving…'); saveTimer = setTimeout(put, 250); }
async function put() {
  try {
    const r = await fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state) });
    if (!r.ok) throw new Error((await r.json()).error);
    setFile('Saved', 'on');
  } catch (e) { setFile('Not saved: ' + e.message, 'bad'); }
}
async function flush() { clearTimeout(saveTimer); await put(); }
function setFile(text, dot) { $('fileState').textContent = text; $('dotFile').className = 'dot' + (dot ? ' ' + dot : ''); }

async function pull(note) {
  const r = await fetch('/api/state', { cache: 'no-store' });
  if (r.status === 404) return false;
  const s = await r.json();
  if (!validState(s)) { setFile('lab-state.json failed validation', 'bad'); return true; }
  state = s; remember();
  if (sel?.type === 'node' && !node(sel.id)) sel = null;
  if (sel?.type === 'edge' && !state.edges[sel.k]) sel = null;
  renderAll();
  if (note) { setFile(note, 'on'); status('The patch changed on disk (probably Claude). Reloaded. ⌘Z undoes it.'); }
  return true;
}

function connectEvents() {
  const es = new EventSource('/api/events');
  es.addEventListener('hello', () => setFile('Saved', 'on'));
  es.addEventListener('state', () => pull('Updated by Claude'));
  es.addEventListener('max', (ev) => fromMax(JSON.parse(ev.data)));
  es.addEventListener('osc', (ev) => {
    const d = JSON.parse(ev.data), ago = d.lastFromMax ? (Date.now() - d.lastFromMax) / 1000 : Infinity;
    $('dotMax').className = 'dot' + (ago < 5 ? ' on' : '');
    $('maxState').textContent = ago < 5 ? 'Max connected' : ago < 60 ? `Max heard ${Math.round(ago)} s ago` : 'Max not connected';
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
// Put new boxes where you can see them, below anything already there.
function freeSpot() {
  const v = $('viewport');
  let x = Math.round((v.scrollLeft / zoom + 30) / 5) * 5, y = Math.round((v.scrollTop / zoom + 30) / 5) * 5;
  while (state.nodes.some((n) => Math.abs(n.y - y) < 60 && x < n.x + W(n) + 20 && n.x < x + 160) && y < CH - 80) y += 75;
  return [x, Math.min(y, CH - 80)];
}
function insert(ref, name, syntax) {
  const [x, y] = freeSpot();
  const n = add(ref, x, y, name, syntax);
  sel = { type: 'node', id: n.id };
  switchTab('patch'); save(); scrollTo(n); status(`Added ${n.name}. Drag it into place, then cable it.`);
  return n;
}
function scrollTo(n) { const v = $('viewport'); v.scrollTo({ left: Math.max(0, n.x * zoom - 40), top: Math.max(0, n.y * zoom - 40), behavior: 'smooth' }); }
function loadRecipe(i) {
  const r = recipeState(recipes[i], 1);
  Object.assign(state, r);
  sel = null; armed = null;
  save(); renderAll(); fit();
  status(`Loaded "${r.title}". Click any box or cable to read it.`);
}
function removeSelected() {
  if (sel?.type === 'edge') state.edges.splice(sel.k, 1);
  else if (sel?.type === 'node') { state.nodes = state.nodes.filter((n) => n.id !== sel.id); state.edges = state.edges.filter((e) => e.a !== sel.id && e.b !== sel.id); }
  else return;
  sel = null; armed = null; save(); renderAll(); status('Deleted. ⌘Z brings it back.');
}
// Typing new object text can turn the box into a different object; drop cables that no longer fit.
function retext(n, text) {
  n.syntax = text;
  if (!['message', 'comment', 'idea'].includes(n.ref) && entryOf(n).maxclass === 'newobj') {
    const r = refFromText(text);
    // keep your own label; replace it only if it was the old object's default name
    if (r && r !== n.ref) { if (n.name === lib[n.ref]?.name || /^(New|Untitled)/.test(n.name)) n.name = lib[r].name; n.ref = r; }
  }
  const e = entryOf(n), before = state.edges.length;
  state.edges = state.edges.filter((x) => (x.a !== n.id || x.o < e.outputs.length) && (x.b !== n.id || x.i < e.inputs.length));
  const dropped = before - state.edges.length;
  status(dropped ? `${dropped} cable${dropped > 1 ? 's' : ''} removed: the box no longer has those ports.` : refFromText(text) ? `Now a [${text.split(' ')[0]}] box.` : 'Updated.');
}
const compat = (a, b) => a.domain === 'concept' || b.domain === 'concept' || b.domain === 'mixed' || a.domain === b.domain;
// Connect the armed outlet to inlet i of n. Wrong cables are refused, or fixed with a converter box.
function wireTo(n, i) {
  if (!armed) { status('Click an outlet first: a tab on the bottom edge of a box.'); return; }
  const a = node(armed.a), o = armed.o, r = rateCable(state, a, o, n, i);
  if (r.level === 'bad') {
    const fix = r.fixes.find((f) => f.insert);
    if (fix) { applyFix(fix, { a: a.id, o, b: n.id, i }); status(`${r.reasons[0]} Added [${fix.insert.syntax}] in between.`); return; }
    status('✕ ' + r.reasons[0]); return;
  }
  state.edges.push({ a: a.id, o, b: n.id, i, on: true });
  sel = { type: 'edge', k: state.edges.length - 1 }; armed = null; snapped = null; save(); renderAll();
  status(r.level === 'good' ? '✓ ' + r.reasons[0] : `! Cabled, but: ${r.reasons[0]}${r.fixes.length ? ' A fix is in the right-hand panel.' : ''}`);
}
// Apply a suggested fix to a cable (existing: k given) or to a cable about to be made.
function applyFix(fix, { a, o, b, i, k }) {
  if (fix.insert) {
    const A = node(a), B = node(b), ea = entryOf(A), eb = entryOf(B);
    const x = Math.round(((portX(A, o, ea.outputs.length) + portX(B, i, eb.inputs.length)) / 2 - 20) / 5) * 5;
    const y = Math.round(((A.y + 16 + H(A) + B.y) / 2 - 19) / 5) * 5;
    const m = add(fix.insert.ref, x, Math.max(5, y), undefined, fix.insert.syntax);
    if (k !== undefined) state.edges.splice(k, 1);
    state.edges.push({ a, o, b: m.id, i: 0, on: true }, { a: m.id, o: 0, b, i, on: true });
    sel = { type: 'node', id: m.id };
  } else if (fix.retext) { const n = node(fix.retext.id); retext(n, fix.retext.syntax); sel = { type: 'node', id: n.id }; }
  else if (fix.swap) {
    const n = node(fix.swap.id);
    if (n.name === lib[n.ref]?.name) n.name = lib[fix.swap.ref].name;
    n.ref = fix.swap.ref; n.syntax = fix.swap.syntax; sel = { type: 'node', id: n.id };
  }
  armed = null; snapped = null; save(); renderAll();
}
const fixButtons = (r, ctx) => { const b = el('div', 'fixes'); for (const f of r.fixes) b.append(btn(f.label, () => { applyFix(f, ctx); status('Fixed: ' + f.label.replace(/^./, (c) => c.toLowerCase()) + '. ⌘Z undoes it.'); }, 'fix')); return b; };
function status(s) { $('status').textContent = s; }

// ---------- canvas ----------
function applyZoom() {
  $('canvas').style.transform = `scale(${zoom})`;
  $('sizer').style.width = CW * zoom + 'px'; $('sizer').style.height = CH * zoom + 'px';
  $('zoomPct').textContent = Math.round(zoom * 100) + '%';
  localStorage.setItem('field-lab-zoom', zoom);
}
function setZoom(z) { zoom = Math.min(1.5, Math.max(0.4, Math.round(z * 20) / 20)); applyZoom(); }
function fit() {
  if (!state.nodes.length) { setZoom(1); return; }
  const v = $('viewport'), maxX = Math.max(...state.nodes.map((n) => n.x + W(n))) + 30, maxY = Math.max(...state.nodes.map((n) => n.y + 40)) + 30;
  setZoom(Math.min(1, v.clientWidth / maxX, v.clientHeight / maxY));
  v.scrollTo(0, 0);
}
function renderCanvas() {
  const holder = $('nodes'); holder.replaceChildren();
  for (const n of state.nodes) {
    const e = entryOf(n), w = W(n);
    const a = el('div', 'node' + (sel?.type === 'node' && sel.id === n.id ? ' sel' : '') + (n.on === false ? ' off' : ''));
    a.style.left = n.x + 'px'; a.style.top = n.y + 'px';
    a.append(el('div', 'name', n.name));
    const c = cls(n), box = el('div', 'box ' + (c === 'idea' ? 'idea' : UI_SIZE[c] ? 'uibox' : c === 'message' ? 'msgbox' : c === 'comment' ? 'cmtbox' : 'obj'));
    box.style.width = w + 'px'; box.style.height = H(n) + 'px';
    box.append(face(c, label(n), n.name, sampleOf(e)));
    box.title = `${n.name} · ${e.name}`;
    for (const [side, ps] of [['in', e.inputs], ['out', e.outputs]]) ps.forEach((pp, j) => {
      const kind = side === 'in' ? inletKind(pp, j) : pp.domain === 'signal' ? 'signal' : 'out';
      let cand = '';
      if (side === 'in' && armed && armed.a !== n.id) cand = ' cand-' + rateCable(state, node(armed.a), armed.o, n, j).level;
      if (side === 'in' && snapped && snapped.n.id === n.id && snapped.i === j) cand += ' snapped';
      const b = el('button', `port ${side} ${kind}${cand}` + (side === 'out' && armed?.a === n.id && armed.o === j ? ' armed' : ''));
      b.style.left = (portX(n, j, ps.length) - n.x - 1) + 'px';
      b.title = side === 'in' ? `Inlet ${j + 1}: ${pp.label} · ${kind === 'hot' ? 'hot, makes the box send' : kind === 'cold' ? 'cold, only stores' : 'signal'}` : `Outlet ${j + 1}: ${pp.label}${kind === 'signal' ? ' · signal' : ''}`;
      b.setAttribute('aria-label', b.title);
      b.onpointerdown = (ev) => ev.stopPropagation();
      b.onclick = (ev) => {
        ev.stopPropagation();
        if (side === 'in') return wireTo(n, j);
        armed = armed?.a === n.id && armed.o === j ? null : { a: n.id, o: j };
        renderCanvas(); status(armed ? `Cabling from "${pp.label}". Now click an inlet (top edge). Esc cancels.` : 'Cancelled.');
      };
      box.append(b);
    });
    box.onpointerdown = (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault(); box.setPointerCapture(ev.pointerId);
      const sx = ev.clientX, sy = ev.clientY, ox = n.x, oy = n.y; let moved = false;
      box.onpointermove = (v) => {
        const dx = (v.clientX - sx) / zoom, dy = (v.clientY - sy) / zoom;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        moved = true;
        n.x = Math.max(5, Math.min(CW - w - 5, Math.round((ox + dx) / 5) * 5));
        n.y = Math.max(5, Math.min(CH - 45, Math.round((oy + dy) / 5) * 5));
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
  for (const g of ghosts()) {   // suggested next boxes, faded, while cabling
    const a = el('div', 'node ghost'); a.style.left = g.x + 'px'; a.style.top = g.y + 'px';
    const n = { ref: g.ref, syntax: g.syntax, name: g.why, id: 0 }, c = cls(n);
    a.append(el('div', 'name', '+ ' + g.why));
    const box = el('div', 'box ' + (UI_SIZE[c] ? 'uibox' : 'obj')); box.style.width = W(n) + 'px'; box.style.height = H(n) + 'px';
    box.append(face(c, g.syntax, g.why, sampleOf(lib[g.ref])));
    box.title = `Add [${g.syntax}] here and cable it`;
    box.onclick = (ev) => { ev.stopPropagation(); const from = armed; const m = add(g.ref, g.x, g.y, undefined, g.syntax); state.edges.push({ a: from.a, o: from.o, b: m.id, i: 0, on: true }); sel = { type: 'node', id: m.id }; armed = null; snapped = null; save(); renderAll(); status(`Added [${g.syntax}] to ${g.why}.`); };
    a.append(box); holder.append(a);
  }
  drawWires();
  $('canvas').classList.toggle('cabling', !!armed);
}
let pointer = null;   // last mouse position on the canvas, for the cable preview
let snapped = null;   // {n, i, r}: the inlet the cable is pulled towards
const inletXY = (n, i) => [portX(n, i, entryOf(n).inputs.length) + 5, n.y + 16];
const outletXY = (n, o) => [portX(n, o, entryOf(n).outputs.length) + 5, n.y + 16 + H(n)];
function candidates() {
  if (!armed) return [];
  const a = node(armed.a), list = [];
  for (const n of state.nodes) if (n.id !== a.id) entryOf(n).inputs.forEach((_, i) => list.push({ n, i, r: rateCable(state, a, armed.o, n, i) }));
  return list;
}
function ghosts() {
  if (!armed) return [];
  const a = node(armed.a), [ox, oy] = outletXY(a, armed.o);
  return suggestNext(a, armed.o).slice(0, 2).map((g, k) => {
    let x = Math.max(5, ox - 5 + k * 170), y = oy + 50;
    while (state.nodes.some((n) => Math.abs(n.y - y) < 50 && x < n.x + W(n) + 10 && n.x < x + 140)) x += 60;
    return { ...g, x: Math.min(x, CW - 160), y: Math.min(y, CH - 60) };
  });
}
function snapTo(px, py) {
  let best = null, bestD = 42 / zoom;
  for (const c of candidates()) {
    const [x, y] = inletXY(c.n, c.i), d = Math.hypot(px - x, py - y) - (c.r.level === 'good' ? 8 : 0);   // good inlets pull harder
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}
function drawWires() {
  const svg = $('wires'); svg.replaceChildren();
  const path = (d, stroke, width, dash) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', width); if (dash) p.setAttribute('stroke-dasharray', dash); svg.append(p); return p; };
  const curve = (x, y, X, Y) => { const dy = Math.max(20, Math.abs(Y - y) * 0.4); return `M${x} ${y} C${x} ${y + dy} ${X} ${Y - dy} ${X} ${Y}`; };
  state.edges.forEach((e, k) => {
    const a = node(e.a), b = node(e.b); if (!a || !b) return;
    const ea = entryOf(a), eb = entryOf(b), out = ea.outputs[e.o]; if (!out || !eb.inputs[e.i]) return;
    const d = curve(portX(a, e.o, ea.outputs.length) + 5, a.y + 16 + H(a), portX(b, e.i, eb.inputs.length) + 5, b.y + 16);
    const on = e.on !== false && a.on !== false && b.on !== false, chosen = sel?.type === 'edge' && sel.k === k;
    const level = on ? rateCable(state, a, e.o, b, e.i, { existing: true }).level : 'good';
    const col = chosen ? '#C8401A' : !on ? '#8C877D' : level === 'good' ? '#1C1B19' : LEVEL[level];
    if (out.domain === 'signal') { path(d, col, 3.5, on ? null : '3 4'); if (on) path(d, '#FBFAF6', 1.2, '4 3'); }
    else path(d, col, chosen ? 2 : 1.25, on ? null : '3 4');
    const hit = path(d, 'transparent', 12); hit.style.cursor = 'pointer'; hit.style.pointerEvents = 'stroke';
    hit.onclick = (ev) => { ev.stopPropagation(); sel = { type: 'edge', k }; armed = null; renderCanvas(); renderInspector(); };
    if (level !== 'good') {   // a small marker in the middle of a doubtful cable
      const mid = hit.getPointAtLength(hit.getTotalLength() / 2), t = document.createElementNS(NS, 'g');
      t.innerHTML = `<circle cx="${mid.x}" cy="${mid.y}" r="7" fill="${LEVEL[level]}"/><text x="${mid.x}" y="${mid.y + 3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="sans-serif">${level === 'bad' ? '×' : '!'}</text>`;
      t.style.cursor = 'pointer'; t.onclick = hit.onclick; svg.append(t);
    }
  });
  if (armed) {   // faded suggestions: every sensible inlet, and the suggested boxes
    const a = node(armed.a), [ox, oy] = outletXY(a, armed.o);
    for (const c of candidates()) if (c.r.level !== 'bad' && !(snapped && snapped.n.id === c.n.id && snapped.i === c.i)) {
      const [x, y] = inletXY(c.n, c.i);
      const p = path(curve(ox, oy, x, y), LEVEL[c.r.level], 1.25, '2 4'); p.style.opacity = c.r.level === 'good' ? 0.45 : 0.3; p.style.pointerEvents = 'none';
    }
    for (const g of ghosts()) { const p = path(curve(ox, oy, g.x + 5, g.y + 16), '#8C877D', 1.25, '2 4'); p.style.opacity = 0.6; p.style.pointerEvents = 'none'; }
  }
  if (armed && pointer) {
    const a = node(armed.a), [ox, oy] = outletXY(a, armed.o);
    const [ex, ey] = snapped ? inletXY(snapped.n, snapped.i) : pointer;
    const col = snapped ? LEVEL[snapped.r.level] : '#C8401A';
    const p = path(curve(ox, oy, ex, ey), col, snapped ? 2.5 : 1.5, snapped ? null : '4 3'); p.style.pointerEvents = 'none';
  }
  const tip = $('snapTip');
  if (armed && snapped && pointer) {
    const [x, y] = inletXY(snapped.n, snapped.i), r = snapped.r;
    const fix = r.level === 'bad' && r.fixes.find((f) => f.insert);
    tip.textContent = (r.level === 'good' ? '✓ ' : r.level === 'maybe' ? '! ' : '✕ ') + r.reasons[0] + (fix ? ` Click to add [${fix.insert.syntax}] between.` : '');
    tip.className = 'snaptip ' + r.level; tip.style.left = x + 10 + 'px'; tip.style.top = y - 34 + 'px'; tip.hidden = false;
  } else tip.hidden = true;
}

// ---------- inspector: Max / Script / Message ----------
const portsText = (ps, side) => ps.length ? ps.map((p, i) => `${i + 1} ${p.label.replace(/ \((hot|cold)\)/, '')}${side === 'in' ? ' · ' + inletKind(p, i) : p.domain === 'signal' ? ' · signal' : ''}`).join('\n') : 'none';
function lane(tag, ...content) { const l = el('div', 'lane'); const c = el('div'); c.append(...content); l.append(el('div', 'tag', tag), c); return l; }
function flow(a, mid, b) { const f = el('div', 'flow'); f.append(el('code', '', a)); if (mid) f.append(el('span', 'arrow', '→'), el('span', '', mid)); f.append(el('span', 'arrow', '→'), el('code', '', b)); return f; }
function field(label, value, onchange, multi) {
  const wrap = document.createDocumentFragment(), i = el(multi ? 'textarea' : 'input');
  if (!multi) i.type = 'text';
  i.value = value; i.onchange = () => onchange(i.value);
  wrap.append(el('label', '', label), i); return wrap;
}
function portsBlock(e) {
  const g = el('div', 'portgrid');
  g.append(el('span', 'muted', 'Inlets'), el('span', '', portsText(e.inputs, 'in')), el('span', 'muted', 'Outlets'), el('span', '', portsText(e.outputs, 'out')));
  return g;
}

function renderInspector() {
  const lanes = $('lanes'), details = $('details'); lanes.replaceChildren(); details.replaceChildren();
  if (sel?.type === 'edge' && state.edges[sel.k]) return inspectEdge(state.edges[sel.k], lanes, details);
  if (!sel || (sel.type === 'node' && !node(sel.id))) return startHere(lanes, details);
  const n = sel.type === 'node' ? node(sel.id) : null;
  const e = n ? entryOf(n) : lib[sel.id];
  const text = n ? n.syntax : e.syntax;
  $('kind').textContent = (n ? 'In this patch' : 'From the handbook') + ' · ' + e.cat + ' · ' + (e.maxclass === 'newobj' ? 'object box' : e.maxclass === 'comment' ? 'comment' : e.maxclass + ' box');
  $('iname').textContent = n ? n.name : e.name;
  $('meaning').textContent = e.meaning;

  lanes.append(
    lane('Max', n?.ref === 'idea' ? el('span', 'maxbox', n.name) : faceFor(e, text, n?.name || e.name), UI_SIZE[e.maxclass] ? el('div', 'small muted facecap', `[${e.maxclass}] UI object`) : '', portsBlock(e)),
    lane('Script', el('pre', '', e.js)),
    lane('Message', flow(e.msg.in, n?.ref === 'idea' ? '' : text.split(' ')[0], e.msg.out)),
  );
  const dl = el('dl'); dl.append(el('dt', '', 'Arguments'), el('dd', '', e.args)); details.append(dl);
  if (e.related.length) { const c = el('div', 'chips'); for (const r of e.related) if (lib[r]) c.append(btn(lib[r].syntax.split(' ')[0], () => { sel = { type: 'ref', id: r }; renderInspector(); if (tab === 'book') renderCards(); })); details.append(el('label', '', 'Goes well with'), c); }

  const actions = el('div', 'bar'); actions.style.marginTop = '14px';
  if (n) {
    details.append(
      field('Name (your label)', n.name, (v) => { n.name = v; save(); renderAll(); }),
      field(n.ref === 'idea' ? 'Idea text' : 'Object text, as typed in Max', n.syntax, (v) => { retext(n, v); save(); renderAll(); }),
      field('Notes', n.desc, (v) => { n.desc = v; save(); }, true));
    const on = el('label', 'check'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = n.on !== false; cb.onchange = () => { n.on = cb.checked; save(); renderAll(); };
    on.append(cb, ' Include in build'); details.append(on);
    actions.append(btn('Collect', () => collect(n.name, ticket(e, n))), btn('Copy', () => slice('Copy ' + n.name, ticket(e, n))), el('span', 'grow'), btn('Delete', removeSelected, 'quiet'));
  } else {
    actions.append(btn('Add to patch', () => insert(e.id)), btn('Collect', () => collect(e.name, ticket(e))), btn('Copy', () => slice('Copy ' + e.name, ticket(e))));
  }
  details.append(actions);
}

function startHere(lanes, details) {
  const book = tab === 'book';
  $('kind').textContent = 'Start here';
  $('iname').textContent = book ? 'Pick an object' : 'How to read a patch';
  $('meaning').textContent = book
    ? 'Click any card to see the object three ways: the Max box, the same idea in script, and the message it sends.'
    : 'Each box is a Max object. Messages flow down the cables, from outlets on the bottom edge to inlets on the top edge. Click a box or cable to see it three ways.';
  const steps = el('ol', 'steps');
  for (const s of book ? ['Search or pick a category.', 'Click a card to read it here.', 'Add to patch puts it on the canvas.'] : ['Load a recipe, or add objects.', 'Click a box: see Max, Script and Message.', 'Click an outlet, then an inlet, to cable.', 'Build .maxpat writes a real patch file.'])
    steps.append(el('li', '', s));
  lanes.append(steps);
  const key = el('div', 'legend');
  const row = (sample, text) => { const r = el('div', 'legrow'); r.append(sample, el('span', '', text)); key.append(r); };
  const tabS = (cls) => el('span', 'port-sample ' + cls);
  const wire = (sig) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('width', 34); s.setAttribute('height', 10); s.innerHTML = sig ? '<path d="M2 5H32" stroke="#1C1B19" stroke-width="3.5"/><path d="M2 5H32" stroke="#FBFAF6" stroke-width="1.2" stroke-dasharray="4 3"/>' : '<path d="M2 5H32" stroke="#1C1B19" stroke-width="1.25"/>'; return s; };
  row(tabS('hot'), 'Hot inlet: a message here makes the box send');
  row(tabS('cold'), 'Cold inlet: stores the value until the hot inlet fires');
  row(tabS('signal'), 'Signal inlet or outlet: audio, always flowing');
  row(wire(false), 'Message cable: numbers, lists, bangs');
  row(wire(true), 'Signal cable: audio rate');
  details.append(el('label', '', 'Key'), key);
}

function inspectEdge(edge, lanes, details) {
  const a = node(edge.a), b = node(edge.b), ea = entryOf(a), eb = entryOf(b), out = ea.outputs[edge.o], inp = eb.inputs[edge.i];
  const signal = out.domain === 'signal', kind = inletKind(inp, edge.i);
  const msg = signal ? 'signal~' : (ea.msg.out.split(' and ')[edge.o] || ea.msg.out);
  $('kind').textContent = 'Cable · ' + (signal ? 'signal (audio)' : 'message');
  $('iname').textContent = `${a.name} → ${b.name}`;
  $('meaning').textContent = signal
    ? `Audio flows continuously from ${a.name} into ${b.name}, every sample. Nothing is "sent"; it is always on.`
    : `${a.name} sends "${out.label}" into ${b.name}, inlet ${edge.i + 1} (${inp.label.replace(/ \((hot|cold)\)/, '')}). ` + (kind === 'hot' ? 'That inlet is hot: the box sends as soon as this arrives.' : 'That inlet is cold: the value is stored and used the next time the hot inlet fires.');
  const maxl = el('div', 'flow'); maxl.append(faceFor(ea, label(a), a.name), el('span', 'arrow', `outlet ${edge.o + 1} → inlet ${edge.i + 1}`), faceFor(eb, label(b), b.name));
  lanes.append(
    lane('Max', maxl),
    lane('Script', el('pre', '', `// make this cable\np.connect(n${a.id}, ${edge.o}, n${b.id}, ${edge.i});\n\n// what ${a.name} does, in v8\n${signal ? '// nothing: signals stay in MSP' : `outlet(${edge.o}, ${jsAtoms(msg)});`}`)),
    lane('Message', flow(msg, '', `${b.name} · ${kind}`)),
  );
  const rate = rateCable(state, a, edge.o, b, edge.i, { existing: true });
  const verdict = el('div', 'verdict ' + rate.level);
  verdict.append(el('strong', '', rate.level === 'good' ? '✓ Makes sense' : rate.level === 'maybe' ? '! Could work, check this' : '✕ Won\'t work'), el('div', '', rate.reasons.join(' ')));
  if (rate.fixes.length) verdict.append(fixButtons(rate, { a: edge.a, o: edge.o, b: edge.b, i: edge.i, k: sel.k }));
  details.append(verdict);
  const actions = el('div', 'bar'); actions.style.marginTop = '14px';
  actions.append(btn(edge.on === false ? 'Turn on' : 'Turn off', () => { edge.on = edge.on === false; save(); renderAll(); }), el('span', 'grow'), btn('Delete', removeSelected, 'quiet'));
  details.append(actions);
}

// "0.5 100" -> [0.5, 100]; "0.735" -> 0.735; "bang" -> "bang"
const jsAtoms = (msg) => { const a = String(msg).split(/\s+/).filter(Boolean).map((x) => (/^-?\d*\.?\d+\.?$/.test(x) ? String(parseFloat(x)) : JSON.stringify(x))); return a.length > 1 ? `[${a.join(', ')}]` : a[0] || '""'; };
const ticket = (e, n) => [n ? n.name : e.name, `Max: [${n ? n.syntax : e.syntax}] (${e.maxclass})`, `Inlets: ${portsText(e.inputs, 'in').replace(/\n/g, '; ')}`, `Outlets: ${portsText(e.outputs, 'out').replace(/\n/g, '; ')}`, `Message: ${e.msg.in} -> ${e.msg.out}`, `Script:\n${e.js}`, `Meaning: ${e.meaning}`, `Arguments: ${e.args}`, n?.desc ? 'Note: ' + n.desc : ''].filter(Boolean).join('\n');

// ---------- translation panel ----------
const TR = {
  msg: 'Every cable, in the order it was made, as the message it carries.',
  max: 'The .maxpat file Build writes. Max reads boxes and lines, and works out port counts again when it opens.',
  js: 'The same patch as v8 scripting. Paste into a [v8] in an empty patcher, then send it the message "build".',
};
function renderTranslate() {
  document.querySelectorAll('[data-tr]').forEach((b) => b.classList.toggle('on', b.dataset.tr === tr));
  const body = $('trBody'); body.replaceChildren();
  $('trNote').textContent = TR[tr];
  if (tr === 'msg') {
    const rows = messageTrace(state);
    if (!rows.length) { body.append(el('p', 'muted', 'No cables yet.')); return; }
    const t = el('table', 'trace'), head = el('tr');
    for (const h of ['From', 'Message', 'To', 'Effect']) head.append(el('th', '', h));
    t.append(head);
    rows.forEach((m, k) => {
      const r = el('tr');
      r.append(el('td', '', `${m.from.replace(/^N\d+ /, '')} · out ${m.outlet}`), el('td', 'msg' + (m.domain === 'signal' ? ' sig' : ''), m.message), el('td', '', `${m.to.replace(/^N\d+ /, '')} · in ${m.inlet}`), el('td', 'eff ' + m.kind, m.kind === 'hot' ? 'makes it send' : m.kind === 'cold' ? 'stored' : 'flows'));
      r.onclick = () => { sel = { type: 'edge', k: state.edges.findIndex((e) => e.on !== false && `${nid(node(e.a))} ${node(e.a).name}` === m.from && e.o === m.outlet - 1 && `${nid(node(e.b))} ${node(e.b).name}` === m.to && e.i === m.inlet - 1) }; renderCanvas(); renderInspector(); };
      t.append(r);
    });
    body.append(t);
  } else body.append(el('pre', '', tr === 'max' ? JSON.stringify(toMaxpat(state), null, 2) : toV8Builder(state)));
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
    rep.append(el('div', r.ok ? 'ok' : 'err', r.written ? `Wrote ${r.file}` : 'Not written: fix the problems below first.'));
    for (const x of r.errors) rep.append(el('div', 'err', '✕ ' + x));
    for (const x of r.warnings) rep.append(el('div', 'warn', '! ' + x));
    for (const x of r.notes || []) rep.append(el('div', 'muted', x));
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
    const who = el('div', 'who'); who.append(el('span', '', n.kind), el('span', 'grow'), btn('Remove', () => { state.notes.splice(i, 1); save(); renderNotes(); }, 'quiet'));
    d.append(who, el('div', '', n.text)); a.append(d);
  });
  const c = $('collected'); c.replaceChildren();
  if (state.collection.length) {
    c.append(el('label', '', `Collected (${state.collection.length})`));
    state.collection.forEach((n, i) => { const d = el('div', 'note'); const who = el('div', 'who'); who.append(el('span', '', n.title), el('span', 'grow'), btn('Copy', () => slice(n.title, n.text), 'quiet'), btn('Remove', () => { state.collection.splice(i, 1); save(); renderNotes(); }, 'quiet')); d.append(who); c.append(d); });
  }
}
function collect(title, text) { state.collection.push({ title, text }); save(); renderNotes(); status(`Collected "${title}". It's in the Notes panel, and Claude can read it.`); }

// ---------- handbook ----------
function renderCards() {
  const q = $('search').value.toLowerCase(), cat = $('category').value, a = $('cards'); a.replaceChildren();
  for (const e of entries.filter((e) => (cat === 'All' || e.cat === cat) && JSON.stringify(e).toLowerCase().includes(q))) {
    const c = el('button', 'card' + (sel?.type === 'ref' && sel.id === e.id ? ' on' : ''));
    const top = el('div', 'cardtop'); top.append(faceFor(e, e.syntax, e.name), el('span', 'muted small', e.cat));
    c.append(top, el('strong', '', e.name), el('p', '', e.meaning), flow(e.msg.in, '', e.msg.out));
    c.onclick = () => { sel = { type: 'ref', id: e.id }; renderCards(); renderInspector(); };
    a.append(c);
  }
  if (!a.children.length) a.append(el('p', 'muted', 'Nothing matches.'));
}

// ---------- misc ----------
function slice(title, text) { $('confirmTitle').textContent = title; $('slice').value = text; $('confirm').showModal(); }
function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })), a = el('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function switchTab(t) {
  tab = t; $('patchView').hidden = t !== 'patch'; $('bookView').hidden = t !== 'book';
  $('tabPatch').classList.toggle('on', t === 'patch'); $('tabBook').classList.toggle('on', t === 'book');
  if (t === 'book') { if (sel?.type === 'node') sel = { type: 'ref', id: node(sel.id)?.ref }; if (!lib[sel?.id]) sel = null; renderCards(); }
  else if (sel?.type === 'ref') sel = null;
  renderAll();
}
// Live check under the canvas: what Build would warn about, as you patch.
function renderCheck() {
  const box = $('check'); box.replaceChildren();
  const items = [];
  state.edges.forEach((e, k) => {
    const a = node(e.a), b = node(e.b); if (!a || !b || e.on === false || a.on === false || b.on === false) return;
    const r = rateCable(state, a, e.o, b, e.i, { existing: true });
    if (r.level !== 'good') items.push({ r, k, e, a, b });
  });
  const c = checkPatch(state), other = c.errors.filter((x) => !x.includes('→'));
  if (!items.length && !other.length) box.append(el('div', 'ok', '✓ Nothing to check'));
  else box.append(el('div', 'checkhead', `${items.length + other.length} thing${items.length + other.length > 1 ? 's' : ''} to check`));
  for (const x of other) box.append(el('div', 'err', '✕ ' + x));
  for (const { r, k, e, a, b } of items) {
    const row = el('div', 'issue ' + r.level);
    const head = el('button', 'issuehead', `${r.level === 'bad' ? '✕' : '!'} ${a.name} → ${b.name}, inlet ${e.i + 1}`);
    head.onclick = () => { sel = { type: 'edge', k }; renderCanvas(); renderInspector(); };
    row.append(head, el('div', 'why', r.reasons.join(' ')), fixButtons(r, { a: e.a, o: e.o, b: e.b, i: e.i, k }));
    box.append(row);
  }
  for (const x of c.notes) box.append(el('div', 'muted small', x));
}
function renderAll() {
  $('title').textContent = state.title || 'Untitled';
  $('desc').textContent = state.desc || '';
  const ri = recipes.findIndex((r) => r.name === state.title); if (ri >= 0) $('recipes').value = ri;
  renderCanvas(); renderInspector(); renderTranslate(); renderNotes(); renderCheck();
}

for (const [id, values] of [['recipes', recipes.map((r, i) => [i, r.name])], ['addSelect', entries.map((e) => [e.id, `${e.name}  ·  ${e.syntax}`])], ['category', ['All', ...new Set(entries.map((e) => e.cat))].map((c) => [c, c])]])
  for (const [v, t] of values) { const o = el('option', '', t); o.value = v; $(id).append(o); }

$('tabPatch').onclick = () => switchTab('patch');
$('tabBook').onclick = () => switchTab('book');
$('search').oninput = renderCards; $('category').onchange = renderCards;
$('load').onclick = () => { if (!state.nodes.length || confirm('Replace the patch on the canvas? Notes stay, and ⌘Z undoes it.')) loadRecipe(+$('recipes').value); };
$('blank').onclick = () => { if (state.nodes.length && !confirm('Clear the canvas? Notes stay, and ⌘Z undoes it.')) return; Object.assign(state, { nodes: [], edges: [], title: 'Untitled', desc: '' }); sel = null; armed = null; save(); renderAll(); };
$('add').onclick = () => insert($('addSelect').value);
$('idea').onclick = () => insert('idea', 'New idea', '');
$('build').onclick = build;
$('zoomOut').onclick = () => setZoom(zoom - 0.1);
$('zoomIn').onclick = () => setZoom(zoom + 0.1);
$('zoomFit').onclick = fit;
$('undo').onclick = () => undo(undoStack, redoStack, 'undo');
$('redo').onclick = () => undo(redoStack, undoStack, 'redo');
document.querySelectorAll('[data-tr]').forEach((b) => (b.onclick = () => { tr = b.dataset.tr; renderTranslate(); }));
$('copyTr').onclick = () => slice('Copy ' + { msg: 'messages', max: 'Max patch', js: 'v8 script' }[tr], trText());
$('canvas').onclick = (ev) => {
  if (armed && snapped) return wireTo(snapped.n, snapped.i);   // magnetic: click near an inlet to land on it
  if (ev.target === $('canvas') || ev.target === $('wires') || ev.target === $('nodes')) { armed = null; snapped = null; sel = null; renderCanvas(); renderInspector(); }
};
$('canvas').onpointermove = (ev) => {
  if (!armed) return;
  const r = $('canvas').getBoundingClientRect(); pointer = [(ev.clientX - r.left) / zoom, (ev.clientY - r.top) / zoom];
  const s2 = snapTo(...pointer), changed = (s2?.n.id ?? -1) !== (snapped?.n.id ?? -1) || s2?.i !== snapped?.i;
  snapped = s2; if (changed) renderCanvas(); else drawWires();
};
$('yes').onclick = async () => { const t = $('slice').value; try { await navigator.clipboard.writeText(t); $('confirm').close(); status('Copied.'); } catch { $('slice').select(); $('confirmTitle').textContent = 'Clipboard blocked: press ⌘C'; } };
$('no').onclick = () => $('confirm').close();
$('commitNote').onclick = () => { const t = $('draft').value.trim(); if (!t) return; state.notes.push({ kind: $('noteKind').value, text: t }); $('draft').value = ''; save(); renderNotes(); };
$('backup').onclick = () => download('field-lab-backup.json', JSON.stringify(state, null, 2), 'application/json');
$('import').onclick = () => $('file').click();
$('file').onchange = async () => { try { const s = JSON.parse(await $('file').files[0].text()); if (!validState(s)) throw Error('not a Field lab backup'); if (confirm('Replace everything with this backup? ⌘Z undoes it.')) { state = s; sel = null; save(); renderAll(); fit(); } } catch (e) { alert('Could not import: ' + e.message); } $('file').value = ''; };
document.addEventListener('keydown', (ev) => {
  if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || $('confirm').open) return;
  const mod = ev.metaKey || ev.ctrlKey;
  if (mod && ev.key.toLowerCase() === 'z') { ev.preventDefault(); return ev.shiftKey ? undo(redoStack, undoStack, 'redo') : undo(undoStack, redoStack, 'undo'); }
  if (ev.key === 'Escape') { armed = null; snapped = null; renderCanvas(); status('Cancelled.'); }
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && (sel?.type === 'node' || sel?.type === 'edge')) { ev.preventDefault(); removeSelected(); }
});

applyZoom();
setupPad();
connectEvents();
if (!(await pull())) { loadRecipe(0); await flush(); }
renderAll();
