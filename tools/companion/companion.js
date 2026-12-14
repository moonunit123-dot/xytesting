// ---- Field companion: a phone-sized node patcher. Same state shape, rules and exports as the desktop Lab. ----
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KEY = 'field-companion-v1';
const fmtN = (v) => typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/0+$/, '')) : String(v);

// Nearest idea in Audulus, where every wire is a signal and there are no hot or cold inlets.
const AU = {
  pictslider: 'Two Knob nodes (one for x, one for y)', slider: 'Knob node (Audulus has no slider node; a Knob does the job)', 'live.dial': 'Knob node', toggle: 'Trigger node set to toggle',
  button: 'Trigger node (momentary)', number: 'Value node to show it, Constant node to hold it', flonum: 'Value node to show it, Constant node to hold it',
  int: 'Expression node: floor(x)', float: 'Constant node', message: 'Constant node', comment: 'Text node',
  scale: 'Expression node: lo + x * (hi - lo)', zmap: 'Expression node: clamp((x - a) / (b - a), 0, 1)', clip: 'Expression node: clamp(x, lo, hi)',
  '+': 'Expression node: x + n', '*': 'Expression node: x * n', expr: 'Expression node (same idea, Audulus maths)',
  random: 'Random node', metro: 'Clock module, or a Phasor into a Zero Cross', line: 'Spring node or a Smooth module', 'line~': 'Spring node or a Smooth module',
  'sig~': 'Not needed: every Audulus wire is already a signal', 'snapshot~': 'Not needed: read any wire with a Value node',
  '*~': 'Expression node: x * y, or a VCA module', 'lores~': 'Filter node (low-pass)', 'plugin~': 'Input node', 'plugout~': 'Output node',
  pack: 'No lists in Audulus: keep two wires side by side', pak: 'No lists in Audulus: keep two wires side by side', unpack: 'No lists: separate wires already',
  trigger: 'Not needed: Audulus has no firing order', select: 'Expression node: x == n', gate: 'Mux or Demux node',
  print: 'Value node', route: 'No messages: use separate wires', prepend: 'No messages: not needed',
  udpsend: 'None: OSC stays on the Max side', udpreceive: 'None: OSC stays on the Max side', 'live.remote~': 'None: Live only',
  v8: 'Expression node for maths; no scripting in Audulus', v8ui: 'Light, Meter or Waveform nodes for display', 'gen~': 'Expression nodes in a Patch node (a sub-patch)',
};

// ---------- state ----------
const blank = () => ({ nodes: [], edges: [], notes: [], collection: [], next: 1, title: 'Untitled patch', desc: '' });
const fromRecipe = (r) => ({ ...recipeState(r), notes: [], collection: [] });
const sample = () => {
  const s = fromRecipe(recipes.find((r) => r.name === 'Repeating trigger'));
  s.nodes.push({ id: s.next++, ref: 'slider', x: 250, y: 5, name: 'Rate', syntax: 'slider', desc: '', on: true },
    { id: s.next++, ref: 'scale', x: 175, y: 155, name: 'Remap range', syntax: 'scale 0 127 0. 1.', desc: '', on: true });
  s.edges.push({ a: 4, o: 0, b: 5, i: 0, on: true }, { a: 5, o: 0, b: 2, i: 1, on: true });
  s.nodes[1].y = 270; s.nodes[2].y = 390; s.desc = 'Sample: a slider sets the pulse rate (its range needs fixing).';
  return s;
};
// In the desktop Lab (IN_LAB) the patch lives in sessions/lab-state.json on the server: labBridge.js loads and saves it.
let state = blank();
if (!IN_LAB) try { const s = JSON.parse(localStorage.getItem(KEY)); state = s && validState(s) ? s : sample(); } catch { state = sample(); }
let snapJSON = JSON.stringify(state);
const hist = [], fut = [];
const persist = () => { if (IN_LAB) return labPush(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
function commit(msg) {
  const now = JSON.stringify(state);
  if (now !== snapJSON) { hist.push(snapJSON); if (hist.length > 80) hist.shift(); snapJSON = now; fut.length = 0; }
  persist(); render(); if (msg) status(msg);
}
function undo() {
  if (!hist.length) return status('Nothing to undo.');
  fut.push(JSON.stringify(state));
  state = JSON.parse(hist.pop()); snapJSON = JSON.stringify(state); stopSim();
  sel = null; armed = null; persist(); closeSheet(); render(); status('Undone.');
}
function redo() {
  if (!fut.length) return status('Nothing to redo.');
  hist.push(JSON.stringify(state));
  state = JSON.parse(fut.pop()); snapJSON = JSON.stringify(state); stopSim();
  sel = null; armed = null; persist(); closeSheet(); render(); status('Redone.');
}
const node = (id) => state.nodes.find((n) => n.id === id);
let sel = null, armed = null, drag = null, locked = false;
const view = { x: 16, y: 16, z: 1 };

// ---------- geometry (as the Lab draws it: name above, box below) ----------
const measure = document.createElement('canvas').getContext('2d');
measure.font = '12px ui-monospace, Menlo, "SF Mono", monospace';
const cls = (n) => (n.ref === 'idea' ? 'idea' : entryOf(n).maxclass);
const text = (n) => (n.ref === 'idea' ? n.syntax || n.name : n.syntax || entryOf(n).maxclass);
const W = (n) => n.device ? 150 : UI_SIZE[cls(n)]?.[0] ?? Math.max(cls(n) === 'comment' ? 40 : 60, Math.ceil(20 + measure.measureText(text(n)).width));
const H = (n) => n.device ? 58 : UI_SIZE[cls(n)]?.[1] ?? 22;
const ins = (n) => entryOf(n).inputs, outs = (n) => entryOf(n).outputs;
const portX = (n, j, c) => n.x + (c <= 1 ? 0 : (j * (W(n) - 10)) / (c - 1));
const inPt = (n, i) => [portX(n, i, ins(n).length) + 5, n.y + 16];
const outPt = (n, o) => [portX(n, o, outs(n).length) + 5, n.y + 16 + H(n)];
const toWorld = (e) => { const r = $('stage').getBoundingClientRect(); return [(e.clientX - r.left - view.x) / view.z, (e.clientY - r.top - view.y) / view.z]; };
const LEVEL_VAR = { good: 'var(--good)', maybe: 'var(--maybe)', bad: 'var(--bad)' };

// ---------- faces ----------
const vals = new Map(), mem = new Map();
const svg = (w, h, inner) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;
const ICON = {
  sine: 'M2 14 C8 0 12 0 16 14 S24 28 30 14 S38 0 38 6', saw: 'M2 22 L14 4 L14 22 L26 4 L26 22 L38 4',
  steps: 'M3 24 V14 M9 24 V8 M15 24 V18 M21 24 V5 M27 24 V12 M33 24 V20', env: 'M2 24 L8 3 L14 11 L28 11 L38 24',
  filter: 'M2 9 H22 C28 9 30 12 32 18 L36 26', fader: 'M20 3 V25 M13 16 H27',
};
function waveD(type, w, h, cycles = 2) {
  const pts = [];
  for (let x = 0; x <= w; x += 2) {
    const t = (x / w) * cycles, f = t % 1;
    let y = type === 'sine' ? Math.sin(2 * Math.PI * t) : type === 'saw' || type === 'ramp' ? 2 * f - 1 : type === 'square' ? (f < 0.5 ? 1 : -1) : type === 'triangle' ? 1 - 4 * Math.abs(f - 0.5)
      : type === 'env' ? (() => { const u = x / w; return u < 0.12 ? -1 + 2 * u / 0.12 : u < 0.3 ? 1 - 0.8 * (u - 0.12) / 0.18 : u < 0.72 ? 0.2 : 0.2 - 1.2 * (u - 0.72) / 0.28; })() : 0;
    pts.push(`${x} ${(h / 2 - y * (h / 2 - 8)).toFixed(1)}`);
  }
  return 'M' + pts.join(' L');
}
const WAVE = { 'cycle~': 'sine', 'saw~': 'saw', 'phasor~': 'ramp', 'rect~': 'square', 'tri~': 'triangle', 'adsr~': 'env' };
function waveInto(n, inlet = 0, depth = 0) {
  const e = state.edges.find((x) => x.b === n.id && x.i === inlet && x.on !== false), A = e && node(e.a);
  if (!A || depth > 6) return null;
  if (WAVE[A.ref]) return WAVE[A.ref];
  if (A.ref === 'selector~') { const k = mem.get(A.id)?.v ?? +(words(A)[1] ?? 1); return k > 0 ? waveInto(A, k, depth + 1) : 'flat'; }
  return waveInto(A, 0, depth + 1);
}
const STEPS = [0.2, 0.55, 0.35, 0.8, 0.6, 0.25, 0.7, 0.45];
function face(n) {
  const c = cls(n), v = vals.get(n.id), [w, h] = UI_SIZE[c] || [0, 0];
  if (n.device) { const d = devices.find((x) => x.id === n.device);
    return svg(150, 58, `<text x="10" y="22" font-size="13" font-weight="650" fill="currentColor" font-family="system-ui,sans-serif">${esc(n.name)}</text><text x="10" y="40" font-size="10" fill="var(--ink2)" font-family="system-ui,sans-serif">${esc(d?.kind || 'Device')} · tap to unpack</text><g transform="translate(104 15)"><path d="${ICON[d?.icon] || ICON.fader}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`); }
  if (c === 'scope~') { const t = waveInto(n) || 'flat';
    return svg(w, h, `<rect width="${w}" height="${h}" fill="var(--paper2)"/><line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="var(--rule)"/><path d="${waveD(t, w, h)}" fill="none" stroke="var(--accent)" stroke-width="1.6"/><text x="5" y="12" font-size="9" fill="var(--ink3)" font-family="system-ui,sans-serif">${t === 'flat' ? 'nothing in' : t}</text>`); }
  if (c === 'multislider') { const m = mem.get(n.id) || {}, st = m.s || STEPS, bw = w / st.length;
    return svg(w, h, st.map((x, k) => `<rect x="${k * bw + 1.5}" y="${(h - 4) * (1 - x) + 2}" width="${bw - 3}" height="${(h - 4) * x}" fill="${m.cur === k + 1 ? 'var(--accent)' : 'currentColor'}"/>`).join('')); }
  if (c === 'toggle') return svg(w, h, v ? '<path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2"/>' : '<path d="M6 6L18 18M18 6L6 18" stroke="var(--rule)" stroke-width="1.5"/>');
  if (c === 'button') return svg(w, h, '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.5"/>');
  if (c === 'slider') { const f = Math.max(0, Math.min(1, (v ?? 64) / 127)), y = 4 + (h - 8) * (1 - f);
    return svg(w, h, `<rect x="7" y="4" width="6" height="${h - 8}" fill="none" stroke="var(--ink3)"/><rect x="7" y="${y}" width="6" height="${h - 4 - y}" fill="currentColor"/><rect x="2" y="${y - 2}" width="16" height="4" fill="currentColor"/>`); }
  if (c === 'pictslider') { const m = mem.get(n.id) || {}, x = 4 + (w - 8) * (m.x ?? 64) / 127, y = 4 + (h - 8) * (1 - (m.y ?? 64) / 127);
    return svg(w, h, `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="var(--paper2)" stroke="var(--ink3)"/><line x1="${x}" y1="4" x2="${x}" y2="${h - 4}" stroke="var(--rule)"/><line x1="4" y1="${y}" x2="${w - 4}" y2="${y}" stroke="var(--rule)"/><circle cx="${x}" cy="${y}" r="6" fill="currentColor"/><text x="${w - 6}" y="${h - 7}" text-anchor="end" font-size="8" fill="var(--ink3)" font-family="monospace">${Math.round(m.x ?? 64)} ${Math.round(m.y ?? 64)}</text>`); }
  if (c === 'live.dial') { const f = Math.max(0, Math.min(1, (v ?? 51) / 127)), r = 12, cx = 22, cy = 25, a0 = 0.75 * Math.PI, a1 = 2.25 * Math.PI, a = a0 + (a1 - a0) * f;
    const pt = (t) => `${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`;
    return svg(w, h, `<path d="M${pt(a0)} A${r} ${r} 0 1 1 ${pt(a1)}" fill="none" stroke="var(--rule)" stroke-width="3"/><path d="M${pt(a0)} A${r} ${r} 0 ${a - a0 > Math.PI ? 1 : 0} 1 ${pt(a)}" fill="none" stroke="currentColor" stroke-width="3"/><text x="22" y="46" text-anchor="middle" font-size="8" fill="currentColor" font-family="monospace">${esc(fmtN(v ?? 51))}</text>`); }
  if (c === 'number' || c === 'flonum') return `<span style="padding:0 6px;width:100%">▸ ${esc(v === undefined ? (c === 'flonum' ? '0.' : '0') : fmtN(v))}</span>`;
  if (c === 'v8ui' || c === 'jsui') return svg(w, h, `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="none" stroke="var(--ink3)" stroke-dasharray="3 3"/><text x="${w / 2}" y="${h / 2 - 3}" text-anchor="middle" font-size="8" fill="var(--ink2)" font-family="system-ui,sans-serif">insert ${c}</text><text x="${w / 2}" y="${h / 2 + 9}" text-anchor="middle" font-size="8" fill="var(--accent)" font-family="monospace">${esc((words(n)[0] || 'script.js').slice(0, 11))}</text>`);
  if (c === 'ezdac~') { const on = typeof SND !== 'undefined' && SND.on;
    return svg(w, h, `<circle cx="18" cy="18" r="15" fill="${on ? 'var(--accent)' : 'none'}" stroke="currentColor" stroke-width="1.5"/><path d="M10 15h4l5-4v14l-5-4h-4z" fill="${on ? '#fff' : 'currentColor'}"/><path d="M22 13q3 5 0 10" fill="none" stroke="${on ? '#fff' : 'currentColor'}" stroke-width="1.5"/>`); }
  return esc(text(n));
}

// ---------- render ----------
let cands = [];   // inlets rated for the wire being made: {n, i, level, reasons, pt}
function render() {
  if (IN_LAB) labRender();
  $('title').value = state.title || '';
  document.body.classList.toggle('lock', locked);
  const ghosts = armed ? ghostList() : [];
  $('multi').hidden = sel?.type !== 'nodes' || faceView;
  if (sel?.type === 'nodes') $('multiN').textContent = `${sel.ids.length} boxes`;
  $('faceBar').hidden = !faceView;
  if (faceView) {
    ensureFace(); const f = state.face;
    $('nodes').innerHTML = `<div class="frame" style="width:${f.w}px;height:${f.h}px"><span class="flab">${f.kind === 'live' ? 'Live device' : 'Max window'} · ${f.w} × ${f.h}</span></div>` + state.nodes.filter(inFace).map((n) => nodeHTML(n)).join('');
    $('wires').innerHTML = ''; renderFaceBar(); renderCheckDot(); applyView(); $('hint').hidden = true; return;
  }
  $('nodes').innerHTML = state.nodes.map((n) => nodeHTML(n)).join('') + ghosts.map((g, k) => nodeHTML(g.n, k)).join('');
  renderWires(); renderCheckDot(); applyView();
  $('hint').hidden = state.edges.length > 1 || locked;
}
function nodeHTML(n, ghost) {
  const c = cls(n), ui = !!UI_SIZE[c], e = entryOf(n);
  const portHTML = (list, dir) => list.map((pt, j) => {
    const kind = dir === 'in' ? inletKind(pt, j) : pt.domain === 'signal' ? 'signal' : 'hot';
    const cd = dir === 'in' && ghost === undefined && cands.find((x) => x.n.id === n.id && x.i === j);
    const sn = cd && drag?.snap && drag.snap.n.id === n.id && drag.snap.i === j;
    return `<i class="port ${dir} ${kind === 'cold' ? 'cold' : kind === 'signal' ? 'signal' : ''} ${cd ? 'cand-' + cd.level : ''} ${sn ? 'snap' : ''}" style="left:${portX(n, j, list.length) - n.x}px"></i>`;
  }).join('');
  const v = vals.get(n.id), showVal = v !== undefined && !['number', 'flonum', 'live.dial', 'slider', 'pictslider', 'toggle', 'scope~', 'multislider'].includes(c) && !n.device;
  const fv = faceView && ghost === undefined, outside = fv && (n.p[0] + W(n) > state.face.w || n.p[1] + H(n) > state.face.h);
  const klass = ['node', ghost !== undefined ? 'ghost' : '', (sel?.type === 'node' && sel.id === n.id) || (sel?.type === 'nodes' && sel.ids.includes(n.id)) ? 'sel' : '', n.on === false ? 'off' : '', outside ? 'outside' : ''].join(' ');
  return `<div class="${klass}" data-id="${ghost !== undefined ? '' : n.id}" data-c="${esc(c)}" ${ghost !== undefined ? `data-ghost="${ghost}"` : ''} style="left:${fv ? n.p[0] : n.x}px;top:${fv ? n.p[1] - 16 : n.y}px">`
    + `<span class="nm">${esc(ghost !== undefined ? '+ ' + n.why : n.name)}</span>`
    + `<div class="box ${ui ? 'ui' : ''} ${c === 'message' ? 'msg' : ''} ${n.device ? 'dev' : c === 'idea' || c === 'comment' ? 'idea' : ''}" style="width:${W(n)}px;height:${H(n)}px">`
    + face(n) + portHTML(e.inputs, 'in') + portHTML(e.outputs, 'out') + (showVal ? `<span class="val">${esc(fmtN(v))}</span>` : '') + '</div></div>';
}
const curve = ([x1, y1], [x2, y2]) => { const d = Math.max(24, Math.abs(y2 - y1) / 2); return `M${x1} ${y1} C${x1} ${y1 + d} ${x2} ${y2 - d} ${x2} ${y2}`; };
const mid = ([x1, y1], [x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2];
function renderWires() {
  let h = '';
  state.edges.forEach((e, k) => {
    const A = node(e.a), B = node(e.b); if (!A || !B) return;
    const r = rateCable(state, A, e.o, B, e.i, { existing: true }), sig = outs(A)[e.o]?.domain === 'signal';
    const col = r.level === 'good' ? 'var(--ink2)' : LEVEL_VAR[r.level], a = outPt(A, e.o), b = inPt(B, e.i), d = curve(a, b);
    const isSel = sel?.type === 'edge' && sel.k === k;
    h += `<path d="${d}" fill="none" stroke="${isSel ? 'var(--accent)' : col}" stroke-width="${sig ? 3 : 1.6}" ${sig ? 'stroke-dasharray="5 3"' : ''} opacity="${e.on === false ? 0.3 : 1}"/>`;
    if (r.level !== 'good') { const [mx, my] = mid(a, b); h += `<circle cx="${mx}" cy="${my}" r="8" fill="${col}"/><text x="${mx}" y="${my + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${r.level === 'bad' ? '×' : '!'}</text>`; }
    h += `<path class="hit" data-k="${k}" d="${d}" fill="none" stroke="transparent" stroke-width="22" style="pointer-events:stroke"/>`;
  });
  const src = drag?.type === 'wire' ? drag : armed;
  if (src) {
    const A = node(src.a), a = outPt(A, src.o);
    const near = cands.filter((c) => c.level !== 'bad' && !state.edges.some((e) => e.b === c.n.id && e.i === c.i)).sort((p, q) => (p.level === q.level ? 0 : p.level === 'good' ? -1 : 1) || Math.hypot(p.pt[0] - a[0], p.pt[1] - a[1]) - Math.hypot(q.pt[0] - a[0], q.pt[1] - a[1])).slice(0, 4);
    for (const c of near) h += `<path d="${curve(a, c.pt)}" fill="none" stroke="${LEVEL_VAR[c.level]}" stroke-width="1.4" stroke-dasharray="2 5" opacity="0.55"/>`;
    if (armed) ghostList().forEach((g) => { h += `<path d="${curve(a, inPt(g.n, 0))}" fill="none" stroke="var(--ink3)" stroke-width="1.4" stroke-dasharray="2 5" opacity="0.6"/>`; });
    if (drag?.type === 'wire') {
      const end = drag.snap ? drag.snap.pt : drag.cur, col = drag.snap ? LEVEL_VAR[drag.snap.level] : 'var(--ink)';
      h += `<path d="${curve(a, end)}" fill="none" stroke="${col}" stroke-width="2.4"/>`;
    }
  }
  $('wires').innerHTML = h;
}
function applyView() { $('world').style.transform = `translate(${view.x}px,${view.y}px) scale(${view.z})`; $('stage').style.backgroundSize = `${20 * view.z}px ${20 * view.z}px`; $('stage').style.backgroundPosition = `${view.x}px ${view.y}px`; }
function fit() {
  const st = $('stage'), sw = st.clientWidth, sh = st.clientHeight;
  const top = faceView ? ($('faceBar').offsetHeight + 52) : 44, fs = faceView ? state.nodes.filter(inFace) : state.nodes;
  if (!faceView && !fs.length) { Object.assign(view, { x: 16, y: top, z: 1 }); return applyView(); }
  let x0, y0, x1, y1;
  if (faceView) { x0 = -12; y0 = -24; x1 = Math.max(state.face.w, ...fs.map((n) => n.p[0] + W(n))) + 12; y1 = Math.max(state.face.h, ...fs.map((n) => n.p[1] + H(n))) + 12; }
  else { x0 = Math.min(...fs.map((n) => n.x)) - 16; y0 = Math.min(...fs.map((n) => n.y)) - 16; x1 = Math.max(...fs.map((n) => n.x + W(n))) + 40; y1 = Math.max(...fs.map((n) => n.y + 16 + H(n))) + 40; }
  const z = Math.max(0.35, Math.min(1.8, sw / (x1 - x0), (sh - top) / (y1 - y0)));
  Object.assign(view, { z, x: (sw - (x1 - x0) * z) / 2 - x0 * z, y: top + (faceView ? 0 : Math.max(0, (sh - top - (y1 - y0) * z) / 2)) - y0 * z }); applyView();
}

// ---------- cable intelligence (rules from the Lab) ----------
function rateAll(a, o) {
  const A = node(a), list = [];
  for (const B of state.nodes) if (B.id !== a && B.on !== false) ins(B).forEach((_, i) => { const r = rateCable(state, A, o, B, i); list.push({ n: B, i, level: r.level, reasons: r.reasons, fixes: r.fixes, pt: inPt(B, i) }); });
  return list;
}
function ghostList() {
  if (!armed) return [];
  const A = node(armed.a); if (!A) return [];
  const [ox, oy] = outPt(A, armed.o);
  const placed = [];
  const clear = (n) => [...state.nodes, ...placed].every((m) => n.x + W(n) + 12 < m.x || m.x + W(m) + 12 < n.x || n.y + 16 + H(n) + 12 < m.y || m.y + 16 + H(m) + 12 < n.y);
  return suggestNext(A, armed.o).slice(0, 2).map((s, k) => {
    const n = { id: -1 - k, ref: s.ref, syntax: s.syntax, name: s.why, why: s.why, on: true };
    for (let t = 0; t < 40; t++) { n.x = Math.round(ox - 5 + [0, 140, -140, 280][t % 4]); n.y = Math.round(oy + 50 + Math.floor(t / 4) * 45); if (n.x >= 0 && clear(n)) break; }
    placed.push(n); return { ...s, n };
  });
}
function snapTo(w) {
  let best = null, bestD = 46 / view.z;
  for (const c of cands) { const d = Math.hypot(c.pt[0] - w[0], c.pt[1] - w[1]) - (c.level === 'good' ? 8 / view.z : 0); if (d < bestD) { bestD = d; best = c; } }
  return best;
}
function showTip(c, e) {
  const t = $('tip');
  if (!c) { t.hidden = true; return; }
  const r = $('stage').getBoundingClientRect();
  t.className = c.level; t.textContent = (c.level === 'good' ? '✓ ' : c.level === 'maybe' ? '! ' : '✕ ') + c.reasons[0];
  t.hidden = false; t.style.left = Math.min(r.width - 270, Math.max(8, e.clientX - r.left - 120)) + 'px'; t.style.top = Math.max(8, e.clientY - r.top - 90) + 'px';
}
function add(ref, x, y, name, syntax) {
  const n = { id: state.next++, ref, x: Math.round(x / 5) * 5, y: Math.round(y / 5) * 5, name: name || lib[ref]?.name || 'Idea', syntax: syntax ?? lib[ref]?.syntax ?? '', desc: '', on: true };
  state.nodes.push(n); return n;
}
function wireTo(a, o, b, i) {
  const A = node(a), B = node(b), r = rateCable(state, A, o, B, i);
  armed = null; cands = [];
  if (r.level === 'bad') {
    const fix = r.fixes.find((f) => f.insert);
    if (fix) { applyFix(fix, { a, o, b, i }); return status(`${r.reasons[0]} Added [${fix.insert.syntax}] in between.`); }
    render(); return status('✕ ' + r.reasons[0]);
  }
  state.edges.push({ a, o, b, i, on: true });
  commit(r.level === 'good' ? '✓ ' + r.reasons[0] : '! Wired, but: ' + r.reasons[0] + (r.fixes.length ? ' Tap the ! for a fix.' : ''));
}
function retext(n, t) {
  const ref = refFromText(t), old = entryOf(n);
  if (ref && ref !== n.ref && lib[n.ref]?.maxclass === 'newobj') { if (n.name === lib[n.ref].name) n.name = lib[ref].name; n.ref = ref; }
  n.syntax = t; const e = entryOf(n);
  const before = state.edges.length;
  state.edges = state.edges.filter((x) => !((x.a === n.id && x.o >= e.outputs.length) || (x.b === n.id && x.i >= e.inputs.length)));
  return before - state.edges.length + (old === e ? 0 : 0);
}
function applyFix(fix, { a, o, b, i, k }) {
  if (fix.insert) {
    const A = node(a), B = node(b), [ax, ay] = outPt(A, o), [bx, by] = inPt(B, i);
    const m = add(fix.insert.ref, (ax + bx) / 2 - 20, Math.max(5, (ay + by) / 2 - 19), undefined, fix.insert.syntax);
    if (k !== undefined) state.edges.splice(k, 1);
    state.edges.push({ a, o, b: m.id, i: 0, on: true }, { a: m.id, o: 0, b, i, on: true });
  } else if (fix.retext) retext(node(fix.retext.id), fix.retext.syntax);
  else if (fix.swap) { const n = node(fix.swap.id); if (n.name === lib[n.ref]?.name) n.name = lib[fix.swap.ref].name; n.ref = fix.swap.ref; n.syntax = fix.swap.syntax; }
  armed = null; cands = []; commit('Fixed: ' + fix.label.replace(/^./, (c) => c.toLowerCase()) + '. Undo reverses it.');
}
function status(s) { $('status').textContent = s; }

// ---------- check ----------
function issues() {
  const list = [];
  state.edges.forEach((e, k) => {
    const A = node(e.a), B = node(e.b); if (!A || !B || e.on === false) return;
    const r = rateCable(state, A, e.o, B, e.i, { existing: true });
    if (r.level !== 'good') list.push({ k, A, B, e, r });
  });
  return list;
}
function renderCheckDot() {
  const l = issues(), bad = l.some((x) => x.r.level === 'bad');
  $('checkDot').style.background = !l.length ? 'var(--good)' : bad ? 'var(--bad)' : 'var(--maybe)';
  $('checkTxt').textContent = l.length ? `${l.length} to check` : 'Clean';
}

// ---------- play (Lock): a small message simulator, enough to watch values move ----------
const words = (n) => n.syntax.trim().split(/\s+/).slice(1);
const isIntArgs = (a) => a.every((x) => !/[.]/.test(x));
const mm = (n) => { if (!mem.has(n.id)) mem.set(n.id, {}); return mem.get(n.id); };
let timers = [], drawQueued = false;
function show(n, v) { vals.set(n.id, v); if (!drawQueued) { drawQueued = true; setTimeout(() => { drawQueued = false; render(); }, 30); } }
function flash(n) { const d = document.querySelector(`.node[data-id="${n.id}"]`); if (d) { d.classList.add('flash'); setTimeout(() => d.classList.remove('flash'), 90); } }
function send(n, o, v, d = 0) {
  if (d > 80) return status('Stopped: the values ran in a loop.');
  for (const e of state.edges) if (e.a === n.id && e.o === o && e.on !== false) { const B = node(e.b); if (B && B.on !== false) recv(B, e.i, v, d + 1); }
}
const exprFn = (src) => {
  const body = src.replace(/\$[fi](\d)/g, (_, k) => `a[${k - 1}]`);
  const ok = (body.match(/[A-Za-z_]\w*/g) || []).every((w) => ['a', 'pow', 'sqrt', 'abs', 'min', 'max', 'sin', 'cos', 'tan', 'exp', 'log', 'floor', 'ceil', 'round', 'PI'].includes(w));
  if (!ok || /[;{}=`'"\\]/.test(body)) return null;
  try { return new Function('a', `with (Math) { return (${body}); }`); } catch { return null; }
};
function recv(n, i, v, d) {
  const m = mm(n), w = words(n), num = typeof v === 'number' ? v : parseFloat(v), out = (o, x) => { if (o === 0) show(n, x); send(n, o, x, d); };
  sndMsg(n, i, v);
  switch (n.ref) {
    case 'number': case 'int': if (i > 0) { m.v = Math.trunc(num); break; } out(0, v === 'bang' ? (m.v ?? 0) : (m.v = Math.trunc(num) || 0)); break;
    case 'flonum': case 'float': if (i > 0) { m.v = num; break; } out(0, v === 'bang' ? (m.v ?? 0) : (m.v = num || 0)); break;
    case 'toggle': m.v = v === 'bang' ? (m.v ? 0 : 1) : num ? 1 : 0; out(0, m.v); break;
    case 'button': flash(n); out(0, 'bang'); break;
    case 'slider': m.v = Math.max(0, Math.min(127, Math.trunc(num) || 0)); out(0, m.v); break;
    case 'pictslider': { const c7 = (x) => Math.max(0, Math.min(127, Math.round(x) || 0));
      if (v === 'bang') { send(n, 1, m.y ?? 64, d); send(n, 0, m.x ?? 64, d); break; }
      if (i === 1) { m.y = c7(num); send(n, 1, m.y, d); } else { m.x = c7(num); send(n, 0, m.x, d); }
      show(n, `${m.x ?? 64} ${m.y ?? 64}`); break; }
    case 'live.dial': m.v = Math.max(0, Math.min(127, num || 0)); show(n, m.v); send(n, 1, m.v / 127, d); send(n, 0, m.v, d); break;
    case 'scale': case 'zmap': {
      const a = m.args || (m.args = (n.ref === 'scale' ? [0, 127, 0, 1] : [0, 127, 0, 1]).map((x, j) => w[j] !== undefined ? +w[j] : x));
      if (i > 0) { a[i - 1] = num; break; }
      let t = (num - a[0]) / (a[1] - a[0] || 1); if (n.ref === 'zmap') t = Math.max(0, Math.min(1, t));
      let y = a[2] + t * (a[3] - a[2]); if (isIntArgs(w.slice(2, 4)) && w.length >= 3) y = Math.trunc(y); out(0, y); break; }
    case 'clip': { const lo = m.lo ?? +(w[0] ?? 0), hi = m.hi ?? +(w[1] ?? 1); if (i === 1) { m.lo = num; break; } if (i === 2) { m.hi = num; break; } out(0, Math.max(lo, Math.min(hi, num))); break; }
    case '+': case '*': { if (i > 0) { m.arg = num; break; } const k = m.arg ?? +(w[0] ?? (n.ref === '*' ? 1 : 0)); if (v !== 'bang') m.last = num; const x = m.last ?? 0; out(0, n.ref === '+' ? x + k : x * k); break; }
    case 'expr': { const a = m.a || (m.a = []); a[i] = num; if (i > 0) break; const f = m.f === undefined ? (m.f = exprFn(n.syntax.replace(/^expr\s*/, ''))) : m.f; if (!f) { show(n, '?'); break; } out(0, f(a)); break; }
    case 'random': if (i > 0) { m.range = num; break; } out(0, Math.floor(Math.random() * (m.range ?? +(w[0] || 128)))); break;
    case 'metro': {
      if (i === 1) { m.ms = Math.max(1, num); if (m.t) { clearInterval(m.t); m.t = setInterval(() => send(n, 0, 'bang'), m.ms); timers.push(m.t); } show(n, Math.round(m.ms) + ' ms'); break; }
      const on = v === 'bang' || (v !== 'stop' && num !== 0);
      clearInterval(m.t); m.t = null;
      if (on) { const ms = m.ms ?? +(w[0] || 5); send(n, 0, 'bang'); m.t = setInterval(() => send(n, 0, 'bang'), Math.max(1, ms)); timers.push(m.t); show(n, `on · ${Math.round(ms)} ms`); }
      else show(n, 'off');
      break; }
    case 'selector~': if (i === 0) { m.v = Math.max(0, Math.min(ins(n).length - 1, Math.trunc(num) || 0)); show(n, m.v ? 'input ' + m.v : 'off'); } break;
    case 'counter': { const lo = w.length > 1 ? +w[0] : 0, hi = w.length > 1 ? +w[1] : +(w[0] ?? 127);
      if (i === 0) { m.c = m.c === undefined || m.c >= hi ? lo : m.c + 1; out(0, m.c); } else if (i === 2) m.c = num - 1; break; }
    case 'multislider': { const f = /^fetch\s+(\d+)/.exec(String(v)); if (!f) break; const st = m.s || (m.s = STEPS.slice()); m.cur = +f[1]; show(n, m.cur); send(n, 1, st[(m.cur - 1) % st.length] ?? 0, d); break; }
    case 'makenote': { if (i === 1) { m.vel = num; break; } if (i === 2) { m.dur = num; break; } const vel = m.vel ?? +(w[0] ?? 100), dur = m.dur ?? +(w[1] ?? 120), p0 = Math.round(num);
      send(n, 1, vel, d); out(0, p0); const t = setTimeout(() => { send(n, 1, 0, 0); send(n, 0, p0, 0); }, dur); timers.push(t); break; }
    case 'unpack': { const parts = String(v).split(/\s+/); for (let k = parts.length - 1; k >= 0; k--) send(n, k, isNaN(+parts[k]) ? parts[k] : +parts[k], d); show(n, String(v)); break; }
    case 'midiformat': if (i === 0) out(0, '144 ' + v); break;
    case 'adsr~': if (i === 0) show(n, num > 0 ? 'attack ' + fmtN(num) : 'release'); break;
    case 'message': { flash(n); const parts = n.syntax.replace(/\$1/g, v === 'bang' ? 0 : fmtN(v)).split(/\s+/).map((x) => (isNaN(+x) ? x : +x)); out(0, parts.length === 1 ? parts[0] : parts.join(' ')); break; }
    case 'pack': case 'pak': { const it = m.it || (m.it = (w.length ? w : ['0', '0']).map(Number)); it[i] = num; if (i === 0 || n.ref === 'pak') out(0, it.map(fmtN).join(' ')); break; }
    case 'gate': if (i === 0) { m.open = Math.trunc(num); show(n, m.open ? 'open ' + m.open : 'shut'); } else if (m.open) send(n, m.open - 1, v, d); break;
    case 'trigger': { const types = w.length ? w : ['b', 'b']; for (let k = types.length - 1; k >= 0; k--) send(n, k, types[k] === 'b' ? 'bang' : v, d); show(n, fmtN(v)); break; }
    case 'line': case 'line~': case 'sig~': show(n, String(v).split(' ')[0] + (n.ref === 'line' ? '' : ' ~')); if (n.ref === 'line') send(n, 0, parseFloat(v), d); break;
    default: show(n, typeof v === 'number' ? v : String(v));
  }
}
function stopSim() { timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); timers = []; mem.forEach((m) => { m.t = null; }); }
function play(n, e, phase) {
  const m = mm(n), c = n.ref;
  if (phase === 'down') {
    m.y0 = e.clientY; m.v0 = m.v ?? vals.get(n.id) ?? (c === 'slider' ? 64 : c === 'live.dial' ? 51 : 0);
    if (SND_OUTS.has(n.ref)) { sndToggle(); return false; }
    if (c === 'toggle') recv(n, 0, 'bang', 0);
    else if (c === 'button' || c === 'message') recv(n, 0, 'bang', 0);
    else if (c === 'slider') { const w = toWorld(e); recv(n, 0, Math.round(127 * (1 - (w[1] - boxT(n) - 4) / (H(n) - 8))), 0); }
    else if (c === 'pictslider') setXY(n, e);
    if (c === 'multislider') { setStep(n, e); return true; }
    return ['slider', 'pictslider', 'live.dial', 'number', 'flonum'].includes(c);
  }
  const dy = (m.y0 - e.clientY) / view.z;
  if (c === 'multislider') return setStep(n, e);
  if (c === 'pictslider') return setXY(n, e);
  if (c === 'slider') { const w = toWorld(e); recv(n, 0, Math.round(127 * (1 - (w[1] - boxT(n) - 4) / (H(n) - 8))), 0); }
  else if (c === 'live.dial') recv(n, 0, Math.round(Math.max(0, Math.min(127, m.v0 + dy))), 0);
  else if (c === 'number') recv(n, 0, Math.round(m.v0 + dy / 2), 0);
  else if (c === 'flonum') recv(n, 0, Math.round((m.v0 + dy / 100) * 1000) / 1000, 0);
}

function setXY(n, e) {
  const w = toWorld(e), [bw, bh] = UI_SIZE.pictslider, f = (t) => Math.max(0, Math.min(127, Math.round(127 * t)));
  const x = f((w[0] - boxL(n) - 4) / (bw - 8)), y = f(1 - (w[1] - boxT(n) - 4) / (bh - 8));
  recv(n, 1, y, 0); recv(n, 0, x, 0);
}
function setStep(n, e) {
  const m = mm(n), st = m.s || (m.s = STEPS.slice()), [wx, wy] = toWorld(e);
  const k = Math.max(0, Math.min(st.length - 1, Math.floor((wx - boxL(n)) / (W(n) / st.length))));
  st[k] = Math.max(0, Math.min(1, 1 - (wy - boxT(n)) / H(n))); show(n, vals.get(n.id));
}
// ---------- touch ----------
// One finger: select, drag boxes and wires, draw a selection box. Two fingers: move and zoom the view.
// Dragging a wire, a box or a selection near the edge slides the view that way.
const pts = new Map();
let lastTap = 0, pinch = null, spaceDown = false, edgeTimer = null, lastPt = null;
function hitPort(w, dir) {
  const r = 22 / view.z; let best = null, bd = r;
  for (const n of state.nodes) (dir === 'out' ? outs(n) : ins(n)).forEach((_, j) => { const p = dir === 'out' ? outPt(n, j) : inPt(n, j); const d = Math.hypot(p[0] - w[0], p[1] - w[1]); if (d < bd) { bd = d; best = { n, j }; } });
  return best;
}
function cancelDrag() {   // a second finger landed: hand over to the view, losing nothing
  const d = drag; drag = null; $('tip').hidden = true; stopEdge(); $('marq').hidden = true;
  if (!d) return;
  if (d.type === 'wire') { if (d.picked) state.edges.splice(d.pk, 0, d.orig); cands = []; render(); }
  else if ((d.type === 'node' || d.type === 'fnode') && d.moved) commit();
}
const round5 = (v) => Math.round(v / 5) * 5;
function moveDrag(cx, cy) {
  const e = { clientX: cx, clientY: cy }, w = toWorld(e);
  if (drag.type === 'wire') { drag.cur = w; const s = snapTo(w); if (s !== drag.snap) { drag.snap = s; render(); } else renderWires(); showTip(s, e); }
  else if (drag.type === 'node' && drag.moved) {
    const nx = round5(w[0] - drag.dx), ny = round5(w[1] - drag.dy);
    for (const [m, ox, oy] of drag.group || [[drag.n, 0, 0]]) { m.x = nx + ox; m.y = ny + oy; const el = document.querySelector(`.node[data-id="${m.id}"]`); if (el) { el.style.left = m.x + 'px'; el.style.top = m.y + 'px'; } }
    renderWires();
  }
  else if (drag.type === 'fnode' && drag.moved) {
    const f = state.face, n = drag.n;
    n.p = [Math.max(0, Math.min(f.w - W(n), round5(w[0] - drag.dx))), Math.max(0, Math.min(f.h - H(n), round5(w[1] - drag.dy)))];
    const el = document.querySelector(`.node[data-id="${n.id}"]`); if (el) { el.style.left = n.p[0] + 'px'; el.style.top = (n.p[1] - 16) + 'px'; el.classList.remove('outside'); }
  }
  else if (drag.type === 'pan' && drag.moved) { view.x = drag.vx + cx - drag.sx; view.y = drag.vy + cy - drag.sy; applyView(); }
  else if (drag.type === 'box') { drag.cur = w; const [x0, y0] = drag.w0, m = $('marq'); m.hidden = !drag.moved; Object.assign(m.style, { left: Math.min(x0, w[0]) + 'px', top: Math.min(y0, w[1]) + 'px', width: Math.abs(w[0] - x0) + 'px', height: Math.abs(w[1] - y0) + 'px' }); }
  else if (drag.type === 'play') play(drag.n, e, 'move');
}
const EDGE = 44;
function edgeSpeed() {
  if (!drag || !lastPt || !drag.moved || !['wire', 'node', 'fnode', 'box'].includes(drag.type)) return [0, 0];
  const r = $('stage').getBoundingClientRect(), [cx, cy] = lastPt, s = (d) => (d < EDGE ? ((EDGE - Math.max(0, d)) / EDGE) * 14 : 0);
  return [s(cx - r.left) - s(r.right - cx), s(cy - r.top) - s(r.bottom - cy)];
}
function stopEdge() { clearInterval(edgeTimer); edgeTimer = null; }
function edgeCheck() {
  const [vx, vy] = edgeSpeed();
  if ((vx || vy) && !edgeTimer) edgeTimer = setInterval(() => {
    const [sx, sy] = edgeSpeed(); if (!sx && !sy) return stopEdge();
    view.x += sx; view.y += sy; applyView(); moveDrag(...lastPt);
  }, 16);
}
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.overlay')) return;
  try { $('stage').setPointerCapture(e.pointerId); } catch {}
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { cancelDrag(); const [p, q] = [...pts.values()]; pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), z: view.z, x: view.x, y: view.y, cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2 }; return; }
  if (pts.size > 2) return;
  const w = toWorld(e), el = e.target.closest('.node'), id = el && +el.dataset.id, n = id && node(id);
  drag = { sx: e.clientX, sy: e.clientY, moved: false }; lastPt = [e.clientX, e.clientY];
  if (e.pointerType === 'mouse' && (e.button === 1 || spaceDown)) { Object.assign(drag, { type: 'pan', vx: view.x, vy: view.y }); return; }
  if (locked) { if (n && play(n, e, 'down')) Object.assign(drag, { type: 'play', n }); else drag.type = 'empty'; return; }
  if (faceView) { if (n) Object.assign(drag, { type: 'fnode', n, dx: w[0] - n.p[0], dy: w[1] - n.p[1] }); else drag.type = 'empty'; return; }
  if (el?.dataset.ghost !== undefined) { drag.type = 'ghost'; drag.k = +el.dataset.ghost; return; }
  const out = hitPort(w, 'out'), inn = hitPort(w, 'in');
  if (armed && inn && inn.n.id !== armed.a) { drag.type = 'armedIn'; drag.t = inn; return; }
  if (out && (!inn || Math.hypot(...outPt(out.n, out.j).map((v, k) => v - w[k])) <= Math.hypot(...inPt(inn.n, inn.j).map((v, k) => v - w[k])))) {
    Object.assign(drag, { type: 'wire', a: out.n.id, o: out.j, cur: w }); armed = null; cands = rateAll(out.n.id, out.j); render(); return;
  }
  if (inn) {
    const k = state.edges.map((x, k) => [x, k]).reverse().find(([x]) => x.b === inn.n.id && x.i === inn.j);
    if (k) { const [x] = k; state.edges.splice(k[1], 1); Object.assign(drag, { type: 'wire', a: x.a, o: x.o, cur: w, picked: true, pk: k[1], orig: x }); cands = rateAll(x.a, x.o); render(); return; }
  }
  const hit = e.target.closest('.hit');
  if (hit) { drag.type = 'edge'; drag.k = +hit.dataset.k; return; }
  if (n) { const group = sel?.type === 'nodes' && sel.ids.includes(n.id) ? sel.ids.map(node).filter(Boolean).map((m) => [m, m.x - n.x, m.y - n.y]) : null;
    Object.assign(drag, { type: 'node', n, dx: w[0] - n.x, dy: w[1] - n.y, group }); return; }
  Object.assign(drag, { type: 'box', w0: w, cur: w });
});
$('stage').addEventListener('pointermove', (e) => {
  if (!pts.has(e.pointerId)) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pts.size === 2) {
    const [p, q] = [...pts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]), cx = (p[0] + q[0]) / 2, cy = (p[1] + q[1]) / 2, r = $('stage').getBoundingClientRect();
    const z = Math.max(0.3, Math.min(2.5, pinch.z * d / pinch.d)), wx = (pinch.cx - r.left - pinch.x) / pinch.z, wy = (pinch.cy - r.top - pinch.y) / pinch.z;
    Object.assign(view, { z, x: cx - r.left - wx * z, y: cy - r.top - wy * z }); applyView(); return;
  }
  if (!drag || pinch) return;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
  lastPt = [e.clientX, e.clientY]; moveDrag(e.clientX, e.clientY); edgeCheck();
});
const end = (e) => {
  pts.delete(e.pointerId);
  if (pinch) { if (pts.size < 2) pinch = null; return; }
  const d = drag; drag = null; $('tip').hidden = true; stopEdge(); $('marq').hidden = true;
  if (!d) return;
  if (d.type === 'wire') {
    if (d.snap) { cands = []; return wireTo(d.a, d.o, d.snap.n.id, d.snap.i); }
    if (d.picked) { cands = []; return commit('Wire disconnected. Undo puts it back.'); }
    if (!d.moved) { armed = { a: d.a, o: d.o }; render(); return status('Tap a ringed input (green makes sense, amber could work), or a faded box to add it.'); }
    cands = []; render(); return status('Dropped. Let go over an input to wire it.');
  }
  if (d.type === 'armedIn') return wireTo(armed.a, armed.o, d.t.n.id, d.t.j);
  if (d.type === 'ghost') { const g = ghostList()[d.k]; if (!g) return; const a = armed; const m = add(g.ref, g.n.x, g.n.y, undefined, g.syntax); state.edges.push({ a: a.a, o: a.o, b: m.id, i: 0, on: true }); armed = null; cands = []; return commit(`Added [${g.syntax}] to ${g.why}.`); }
  if (d.type === 'edge' && !d.moved) { sel = { type: 'edge', k: d.k }; armed = null; cands = []; render(); return IN_LAB ? labShow() : openEdge(d.k); }
  if (d.type === 'node') { if (d.moved) return commit(d.group ? `Moved ${d.group.length} boxes.` : undefined); sel = { type: 'node', id: d.n.id }; armed = null; cands = []; render(); return IN_LAB && !d.n.device ? labShow() : openNode(d.n); }
  if (d.type === 'fnode') { if (d.moved) return commit(); sel = { type: 'node', id: d.n.id }; render(); return openFaceItem(d.n); }
  if (d.type === 'box' && d.moved) {
    const [x0, y0] = d.w0, [x1, y1] = d.cur, L = Math.min(x0, x1), R = Math.max(x0, x1), T = Math.min(y0, y1), B = Math.max(y0, y1);
    const ids = state.nodes.filter((n) => n.x < R && n.x + W(n) > L && n.y + 16 < B && n.y + 16 + H(n) > T).map((n) => n.id);
    sel = ids.length ? { type: 'nodes', ids } : null; armed = null; cands = []; render();
    return status(ids.length ? `${ids.length} boxes selected. Drag one to move them all.` : 'Nothing inside the box.');
  }
  if (['box', 'empty', 'pan'].includes(d.type) && !d.moved) {
    if (Date.now() - lastTap < 320) { fit(); lastTap = 0; return; }
    lastTap = Date.now();
    if (armed || sel) { armed = null; cands = []; sel = null; render(); status(''); }
  }
};
$('stage').addEventListener('pointerup', end);
$('stage').addEventListener('pointercancel', end);
$('stage').addEventListener('wheel', (e) => {
  e.preventDefault(); const r = $('stage').getBoundingClientRect();
  if (e.ctrlKey || e.metaKey) { const z = Math.max(0.3, Math.min(2.5, view.z * Math.exp(-e.deltaY / 200))), wx = (e.clientX - r.left - view.x) / view.z, wy = (e.clientY - r.top - view.y) / view.z; Object.assign(view, { z, x: e.clientX - r.left - wx * z, y: e.clientY - r.top - wy * z }); }
  else { view.x -= e.deltaX; view.y -= e.deltaY; }
  applyView();
}, { passive: false });
document.addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.target.closest('input,textarea')) spaceDown = true; });
document.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceDown = false; });
function deleteSelected() {
  if (sel?.type !== 'nodes') return; const ids = new Set(sel.ids);
  state.nodes = state.nodes.filter((n) => !ids.has(n.id)); state.edges = state.edges.filter((e) => !ids.has(e.a) && !ids.has(e.b)); sel = null;
  commit(`Deleted ${ids.size} boxes. Undo brings them back.`);
}

// ---------- interface frame (Max presentation mode) ----------
// Each box keeps its patch position (x, y) and, once shown in the interface, a frame position n.p.
let faceView = false;
const CONTROLS = new Set(['toggle', 'button', 'slider', 'pictslider', 'number', 'flonum', 'live.dial', 'v8ui', 'jsui', 'multislider', 'scope~', 'ezdac~']);
const isControl = (n) => CONTROLS.has(cls(n)) && !n.device;
const canShow = (n) => isControl(n) || ['comment', 'message'].includes(cls(n));
const inFace = (n) => !!n.p && !n.hideUI;
const boxL = (n) => (faceView ? n.p[0] : n.x), boxT = (n) => (faceView ? n.p[1] : n.y + 16);
function faceSpot(n) {
  const f = state.face, taken = state.nodes.filter((m) => m !== n && inFace(m));
  for (let y = 8; y < f.h + 400; y += 10) for (let x = 8; x + W(n) <= Math.max(f.w - 8, 8 + W(n)); x += 10)
    if (!taken.some((m) => x < m.p[0] + W(m) + 8 && m.p[0] < x + W(n) + 8 && y < m.p[1] + H(m) + 8 && m.p[1] < y + H(n) + 8)) return [x, y];
  return [8, 8];
}
function ensureFace() {
  state.face ||= { kind: 'live', w: 400, h: 169 };
  for (const n of state.nodes) if (!n.p && !n.hideUI && isControl(n)) n.p = faceSpot(n);
}
function setFace(on) {
  faceView = on; document.body.classList.toggle('face', on); armed = null; cands = []; sel = null;
  $('viewSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'face') === on)));
  if (on) { const had = !!state.face; ensureFace(); if (!had) persist(); }
  render(); fit();
  status(on ? 'Interface: drag controls to arrange them in the frame. This is what shows on the device.' : 'Patch view.');
}
function renderFaceBar() {
  const f = state.face, out = state.nodes.filter((n) => canShow(n) && !inFace(n));
  $('faceBar').innerHTML = `<div class="seg"><button data-k="live" aria-pressed="${f.kind === 'live'}">Live device</button><button data-k="window" aria-pressed="${f.kind === 'window'}">Max window</button></div>`
    + `<label>W <input id="fW" type="number" inputmode="numeric" value="${f.w}"></label><label>H <input id="fH" type="number" inputmode="numeric" value="${f.h}" ${f.kind === 'live' ? 'disabled' : ''}></label>`
    + `<button data-ins="v8ui">+ v8ui</button><button data-ins="jsui">+ jsui</button>`
    + (out.length ? `<div class="tray"><span class="muted">Not shown:</span>${out.map((n) => `<button data-show="${n.id}">+ ${esc(n.name)}</button>`).join('')}</div>` : '');
}
function faceBarClick(e) {
  const b = e.target.closest('button'); if (!b) return; const f = state.face;
  if (b.dataset.k) { f.kind = b.dataset.k; if (f.kind === 'live') f.h = 169; commit(f.kind === 'live' ? 'Live device: 169 pixels tall, width is yours.' : 'Max window: set both sizes.'); fit(); }
  else if (b.dataset.ins) {
    const t = b.dataset.ins, [x, y] = free(...center(), 64, 64), n = add(t, x, y, t === 'v8ui' ? 'Script panel' : 'Script panel (js)', `${t} panel.js`);
    n.p = faceSpot(n); commit(`Added a ${t} panel: tap it to name its script.`);
  }
  else if (b.dataset.show) { const n = node(+b.dataset.show); n.hideUI = false; n.p = faceSpot(n); commit(`${n.name} is in the interface.`); }
}
function faceBarSize(e) {
  const f = state.face, v = Math.round(+e.target.value);
  if (!Number.isFinite(v)) return;
  if (e.target.id === 'fW') f.w = Math.max(100, Math.min(2000, v)); else if (f.kind !== 'live') f.h = Math.max(40, Math.min(1500, v));
  commit(); fit();
}
function openFaceItem(n) {
  const script = ['v8ui', 'jsui'].includes(n.ref), file = script ? (words(n)[0] || '') : '';
  openSheet(`<h2>${esc(n.name)}</h2><p class="muted">${esc(entryOf(n).name)} · at ${n.p[0]}, ${n.p[1]} in the frame</p>`
    + (script ? `<label>Script file<input id="fsFile" value="${esc(file)}" placeholder="panel.js"></label><p class="muted">Max draws this panel from the script; here it is a placeholder of the right size.</p>` : '')
    + `<div class="row"><button id="fsHide">Remove from interface</button><button id="fsPatch">Show in patch</button></div>`, (b) => {
    if (script) b.querySelector('#fsFile').onchange = (e) => { const v = e.target.value.trim().replace(/\s+/g, '_'); if (v) { n.syntax = `${n.ref} ${v}`; commit(`Script set: ${v}.`); } };
    b.querySelector('#fsHide').onclick = () => { n.hideUI = true; closeSheet(); commit(`${n.name} is out of the interface. Add it back from "Not shown".`); };
    b.querySelector('#fsPatch').onclick = () => { closeSheet(); setFace(false); sel = { type: 'node', id: n.id }; render(); };
  });
}

// ---------- sheets ----------
function openSheet(html, bind) { $('sheetBody').innerHTML = html; $('sheet').hidden = false; $('scrim').hidden = false; $('sheet').scrollTop = 0; bind?.($('sheetBody')); }
function closeSheet() { $('sheet').hidden = true; $('scrim').hidden = true; }
$('scrim').onclick = closeSheet;
document.querySelector('.grab').onclick = closeSheet;
const fixRow = (r) => r.fixes.map((f, j) => `<button class="fix" data-fix="${j}">${esc(f.label)}</button>`).join('');

function openNode(n) {
  if (n.device) return openDevice(n);
  const e = entryOf(n), ports = (list, dir) => list.map((pt, j) => `<li>${dir} ${j + 1}: ${esc(pt.label)} <span class="muted">· ${dir === 'in' ? inletKind(pt, j) : pt.domain}</span></li>`).join('');
  openSheet(`<h2>${esc(n.name)}</h2><p class="muted">${esc(e.cat)} · ${esc(e.maxclass)}${n.ref === 'idea' ? '' : ' · ' + esc(e.name)}</p><p>${esc(e.meaning)}</p>
    <h3>Name</h3><input id="fName" value="${esc(n.name)}">
    <h3>Max box text</h3><input id="fText" value="${esc(n.syntax)}" autocapitalize="off" autocorrect="off" spellcheck="false" style="font-family:var(--mono)">
    <div class="lane"><b>Max</b><code>[${esc(n.syntax || e.maxclass)}]</code><div class="muted">${esc(e.args)}</div></div>
    <div class="lane"><b>Script (v8)</b><pre>${esc(e.js)}</pre></div>
    <div class="lane"><b>Message</b><code>in ${esc(e.msg.in)} → out ${esc(e.msg.out)}</code></div>
    <div class="lane"><b>Ports</b><ul style="margin:4px 0;padding-left:18px;font-size:14px">${ports(e.inputs, 'in')}${ports(e.outputs, 'out')}</ul></div>
    <div class="lane"><b>In Audulus</b><span class="au">${esc(AU[n.ref] || 'No direct Audulus node: sketch it with Expression nodes.')}</span></div>
    <div class="row"><button id="fTrace">Trace in console</button><button id="fDup">Duplicate</button><button id="fOff">${n.on === false ? 'Turn on' : 'Turn off'}</button><button id="fDel">Delete</button></div>`, (b) => {
    b.querySelector('#fTrace').onclick = () => { closeSheet(); C.src = 'max:' + n.id; C.mode = 'trace'; saveC(); showTab('console'); };
    b.querySelector('#fName').onchange = (ev) => { n.name = ev.target.value.trim() || n.name; commit('Renamed.'); };
    b.querySelector('#fText').onchange = (ev) => { const lost = retext(n, ev.target.value.trim()); mem.delete(n.id); commit(lost ? `Changed. ${lost} wire${lost > 1 ? 's' : ''} no longer fit and were removed.` : 'Changed.'); openNode(n); };
    b.querySelector('#fDup').onclick = () => { const m = add(n.ref, n.x + 30, n.y + 40, n.name, n.syntax); sel = { type: 'node', id: m.id }; closeSheet(); commit('Duplicated.'); };
    b.querySelector('#fOff').onclick = () => { n.on = n.on === false; closeSheet(); commit(n.on ? 'Turned on.' : 'Turned off: left out of exports.'); };
    b.querySelector('#fDel').onclick = () => { state.nodes = state.nodes.filter((x) => x !== n); state.edges = state.edges.filter((x) => x.a !== n.id && x.b !== n.id); sel = null; closeSheet(); commit('Deleted. Undo brings it back.'); };
  });
}
function openEdge(k) {
  const x = state.edges[k], A = node(x.a), B = node(x.b), r = rateCable(state, A, x.o, B, x.i, { existing: true });
  const head = { good: '✓ Makes sense', maybe: '! Could work, check this', bad: '✕ Won\'t work' }[r.level];
  const tr = messageTrace({ ...state, edges: [x] })[0];
  const rv = rangeView(traceInto(state, B, x.i));
  openSheet(`<h2>${esc(A.name)} → ${esc(B.name)}</h2><p class="muted">outlet ${x.o + 1} (${esc(outs(A)[x.o]?.label || '?')}) → inlet ${x.i + 1} (${esc(ins(B)[x.i]?.label || '?')})</p>
    <div class="verdict ${r.level}"><b>${head}</b>${r.reasons.map((s) => `<p>${esc(s)}</p>`).join('')}</div>
    ${r.fixes.length ? '<h3>Fixes</h3><div class="row">' + fixRow(r) + '</div>' : ''}
    ${rv.html ? `<h3>Range along this wire</h3>${rv.html}` : ''}
    ${tr ? `<div class="lane"><b>Message on this wire</b><code>${esc(tr.message)}</code> <span class="muted">· ${esc(tr.hot || '')}</span></div>` : ''}
    <div class="row"><button id="eOff">${x.on === false ? 'Turn on' : 'Turn off'}</button><button id="eDel">Delete wire</button></div>`, (b) => {
    b.querySelectorAll('[data-fix]').forEach((f) => { f.onclick = () => { closeSheet(); applyFix(r.fixes[+f.dataset.fix], { a: x.a, o: x.o, b: x.b, i: x.i, k }); }; });
    rv.bind(b);
    b.querySelector('#eOff').onclick = () => { x.on = x.on === false; closeSheet(); commit(); };
    b.querySelector('#eDel').onclick = () => { state.edges.splice(k, 1); sel = null; closeSheet(); commit('Wire deleted.'); };
  });
}
let addCat = 'All';
const COMMON = ['number', 'flonum', 'toggle', 'button', 'slider', 'pictslider', 'live.dial', 'message', 'metro', 'scale', 'line~', '*~', 'print'];
const center = () => { const st = $('stage'); return [(st.clientWidth / 2 - view.x) / view.z - 30, (st.clientHeight / 3 - view.y) / view.z]; };
function openAdd(q = '') {
  const cats = ['All', ...new Set(entries.map((e) => e.cat))];
  const ql = q.toLowerCase();
  const list = entries.filter((e) => (addCat === 'All' || e.cat === addCat) && (!ql || (e.name + ' ' + e.syntax + ' ' + e.meaning + ' ' + (AU[e.id] || '')).toLowerCase().includes(ql)));
  const devs = devices.filter((d) => !ql || (d.name + ' ' + d.desc + ' ' + d.kind).toLowerCase().includes(ql));
  openSheet(`<h2>Add</h2><input id="aQ" placeholder="Search: filter, lfo, dial, random…" value="${esc(q)}" autocapitalize="off" autocorrect="off">
    ${devs.length ? `<h3>Devices</h3><p class="muted">Max for Live building blocks. Add one as a single box, or unpacked into the patch inside it.</p>
    <div class="list">${devs.map((d) => `<div class="item dev"><span><b>${esc(d.name)}</b> <span class="muted">· ${esc(d.kind)}</span></span><svg width="40" height="28" aria-hidden="true"><path d="${ICON[d.icon]}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><small>${esc(d.desc)}</small>
      <span class="row" style="grid-column:1/-1;margin:4px 0 0"><button data-box="${d.id}">As a box</button><button data-unpack="${d.id}">Unpacked</button></span></div>`).join('')}</div>` : ''}
    ${ql ? '' : `<h3>Common boxes</h3><div class="chips">${COMMON.map((id) => `<button data-ref="${esc(id)}"><code>${esc(lib[id].syntax)}</code><span>${esc(lib[id].name)}</span></button>`).join('')}</div>`}
    <h3>All objects</h3>
    <div class="cats">${cats.map((c) => `<button aria-pressed="${c === addCat}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="list">${q ? `<button class="item" data-idea="1"><span>Idea: “${esc(q)}”</span><code>no object yet</code><small>A placeholder you can turn into a Max object later.</small></button>` : ''}
    ${list.map((e) => `<button class="item" data-ref="${esc(e.id)}"><span>${esc(e.name)}</span><code>${esc(e.syntax)}</code><small>${esc(e.meaning)}</small></button>`).join('')}</div>`, (b) => {
    const qi = b.querySelector('#aQ');
    qi.oninput = () => { const v = qi.value, pos = qi.selectionStart; openAdd(v); const n = $('aQ'); n.focus(); n.setSelectionRange(pos, pos); };
    b.querySelectorAll('[data-cat]').forEach((c) => { c.onclick = () => { addCat = c.dataset.cat; openAdd(qi.value); }; });
    b.querySelectorAll('[data-ref]').forEach((c) => { c.onclick = () => { const [x, y] = free(...center()); const n = add(c.dataset.ref, x, y); sel = { type: 'node', id: n.id }; closeSheet(); commit(`Added ${n.name}. Drag its bottom tab to wire it.`); }; });
    b.querySelectorAll('[data-box]').forEach((c) => { c.onclick = () => { const d = devices.find((x) => x.id === c.dataset.box), [x, y] = free(...center());
      const n = add('idea', x, y, d.name, 'device ' + d.name); n.device = d.id; n.desc = d.desc; closeSheet(); commit(`Added the ${d.name} device. Tap it to see inside or unpack it.`); }; });
    b.querySelectorAll('[data-unpack]').forEach((c) => { c.onclick = () => { const d = devices.find((x) => x.id === c.dataset.unpack);
      const x0 = state.nodes.length ? Math.max(...state.nodes.map((n) => n.x + W(n))) + 60 : 20, y0 = state.nodes.length ? Math.max(5, Math.min(...state.nodes.map((n) => n.y))) : 10;
      placeDevice(d, x0, y0); closeSheet(); commit(`Unpacked ${d.name}: ${d.items.length} boxes.`); Object.assign(view, { x: 16 - x0 * view.z, y: 16 - y0 * view.z }); applyView(); }; });
    b.querySelector('[data-idea]')?.addEventListener('click', () => { const [x, y] = free(...center()); add('idea', x, y, qi.value.trim(), qi.value.trim()); closeSheet(); commit('Idea added.'); });
  });
}
function placeDevice(d, x0, y0) {
  const mx = Math.min(...d.items.map((it) => it[1])), my = Math.min(...d.items.map((it) => it[2]));
  const made = d.items.map(([ref, x, y, name, syntax]) => add(ref, x0 + x - mx, y0 + y - my, name, syntax));
  for (const [a, o, b, i] of d.links) state.edges.push({ a: made[a].id, o, b: made[b].id, i, on: true });
  return made;
}
function openDevice(n) {
  const d = devices.find((x) => x.id === n.device);
  if (!d) return;
  const inside = d.items.map(([ref, , , name, syntax]) => `<li><code>[${esc(syntax ?? lib[ref].syntax)}]</code> <span class="muted">${esc(name || lib[ref].name)}</span></li>`).join('');
  openSheet(`<h2>${esc(n.name)}</h2><p class="muted">${esc(d.kind)} device · ${d.items.length} boxes inside</p><p>${esc(d.desc)}</p>
    <div class="row"><button class="primary" id="dUnpack">Unpack into its patch</button></div>
    <h3>Inside</h3><ul style="margin:4px 0;padding-left:18px;font-size:14px;line-height:1.7">${inside}</ul>
    <div class="lane"><b>In a Max for Live device</b><span class="au">Start from a new Max ${esc(d.kind)} in Live, then build or paste this patch inside it. Exported as a box, it is only a comment: unpack it first.</span></div>
    <div class="row"><button id="fDel">Delete</button></div>`, (b) => {
    b.querySelector('#dUnpack').onclick = () => {
      state.nodes = state.nodes.filter((x) => x !== n); state.edges = state.edges.filter((x) => x.a !== n.id && x.b !== n.id);
      placeDevice(d, n.x, n.y); sel = null; closeSheet(); commit(`Unpacked ${d.name}. Undo packs it again.`);
    };
    b.querySelector('#fDel').onclick = () => { state.nodes = state.nodes.filter((x) => x !== n); state.edges = state.edges.filter((x) => x.a !== n.id && x.b !== n.id); sel = null; closeSheet(); commit('Deleted. Undo brings it back.'); };
  });
}
function free(x, y, w = 150, h = 80) { for (let k = 0; k < 40; k++) { if (!state.nodes.some((n) => x < n.x + W(n) + 12 && n.x < x + w + 12 && y < n.y + 16 + H(n) + 12 && n.y < y + h + 12)) break; y += 30; } return [Math.max(5, x), Math.max(5, y)]; }
function openModules() {
  openSheet(`<h2>Modules</h2><p class="muted">Ready-made patches from the Field lab. Loading one replaces this patch; Undo brings it back.</p>
    <div class="list"><button class="item" data-blank="1"><span>Clear canvas</span><code>0 nodes</code><small>Start from nothing. Undo brings the old patch back.</small></button>${recipes.map((r, k) => `<button class="item" data-r="${k}"><span>${esc(r.name)}</span><code>${r.items.length} nodes</code><small>${esc(r.desc)}</small></button>`).join('')}
    <button class="item" data-sample="1"><span>Sample: rate slider</span><code>6 nodes</code><small>A toggle-driven pulse with a slider for its rate, and a range to fix.</small></button></div>`, (b) => {
    const load = (s, msg) => { if (IN_LAB) { s.notes = state.notes || []; s.collection = state.collection || []; } stopSim(); vals.clear(); mem.clear(); state = s; sel = null; armed = null; closeSheet(); commit(msg); fit(); };
    b.querySelectorAll('[data-r]').forEach((c) => { c.onclick = () => load(fromRecipe(recipes[+c.dataset.r]), 'Loaded ' + recipes[+c.dataset.r].name + '.'); });
    b.querySelector('[data-sample]').onclick = () => load(sample(), 'Loaded the sample.');
    b.querySelector('[data-blank]').onclick = () => load(blank(), 'Canvas cleared. Undo brings it back.');
  });
}
function openCheck() {
  const l = issues(), rep = checkPatch(state), other = rep.errors.filter((s) => !s.includes(' → '));
  openSheet(`<h2>${l.length || other.length ? 'Things to check' : '✓ Nothing to check'}</h2><p class="muted">The same rules the desktop Lab and its .maxpat build use.</p>
    ${l.map((x, j) => `<div class="issue ${x.r.level}"><b>${x.r.level === 'bad' ? '✕' : '!'} ${esc(x.A.name)} → ${esc(x.B.name)}, inlet ${x.e.i + 1}</b>${x.r.reasons.map((s) => `<p>${esc(s)}</p>`).join('')}<div class="row">${x.r.fixes.map((f, k) => `<button class="fix" data-i="${j}" data-f="${k}">→ ${esc(f.label)}</button>`).join('')}</div></div>`).join('')}
    ${other.map((s) => `<div class="issue bad">${esc(s)}</div>`).join('')}
    ${rep.notes.length ? '<h3>Notes for Max</h3>' + rep.notes.map((s) => `<div class="issue note">${esc(s)}</div>`).join('') : ''}`, (b) => {
    b.querySelectorAll('[data-i]').forEach((f) => { f.onclick = () => { const x = l[+f.dataset.i]; closeSheet(); applyFix(x.r.fixes[+f.dataset.f], { a: x.e.a, o: x.e.o, b: x.e.b, i: x.e.i, k: x.k }); }; });
  });
}
let exTab = 'lab';
function labJSON() { return JSON.stringify({ ...state, notes: state.notes || [], collection: state.collection || [] }, null, 2); }
function openExport() {
  const tabs = { lab: 'Lab file', max: 'Max patch', v8: 'v8 script', msg: 'Messages' };
  const body = exTab === 'lab' ? labJSON() : exTab === 'max' ? JSON.stringify(toMaxpat(state), null, 2) : exTab === 'v8' ? toV8Builder(state)
    : messageTrace(state).map((t) => `${t.from} out ${t.outlet} → ${t.to || ''} in ${t.inlet || ''}: ${t.message}  (${t.hot})`).join('\n') || 'No wires yet.';
  const help = { lab: 'Paste into a file named lab-state.json, or use Import in the desktop Field lab. Same format, same rules.', max: 'Save as a .maxpat file and open it in Max, or copy and use File › New From Clipboard in Max.', v8: 'Paste into a [v8] box script and send it bang: it builds the patch in the open patcher.', msg: 'What travels down each wire, as Max\'s print would show it.' }[exTab];
  openSheet(`<h2>Export</h2><div class="seg">${Object.entries(tabs).map(([k, t]) => `<button aria-pressed="${k === exTab}" data-t="${k}">${t}</button>`).join('')}</div>
    <p class="muted">${esc(help)}</p><div class="row"><button class="primary" id="xCopy">Copy</button><span class="muted" id="xMsg" style="align-self:center"></span></div><pre id="xOut">${esc(body)}</pre>
    <h3>Import</h3><p class="muted">Paste a Lab file (lab-state.json) to open it here.</p><textarea id="xIn" placeholder="{ &quot;nodes&quot;: … }"></textarea><div class="row"><button id="xLoad">Open pasted patch</button></div>`, (b) => {
    b.querySelectorAll('[data-t]').forEach((t) => { t.onclick = () => { exTab = t.dataset.t; openExport(); }; });
    b.querySelector('#xCopy').onclick = async () => {
      try { await navigator.clipboard.writeText(body); b.querySelector('#xMsg').textContent = 'Copied.'; }
      catch { const r = document.createRange(); r.selectNodeContents(b.querySelector('#xOut')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.querySelector('#xMsg').textContent = 'Selected: use your copy command.'; }
    };
    b.querySelector('#xLoad').onclick = () => {
      try { const s = JSON.parse(b.querySelector('#xIn').value); s.notes ||= []; s.collection ||= []; if (!Number.isInteger(s.next)) s.next = Math.max(0, ...s.nodes.map((n) => n.id)) + 1;
        if (!validState(s)) throw Error('not a Field lab patch'); stopSim(); vals.clear(); mem.clear(); state = s; sel = null; closeSheet(); commit('Opened the pasted patch.'); fit(); }
      catch (err) { b.querySelector('#xIn').setCustomValidity(''); status('Could not open it: ' + err.message); b.querySelector('#xMsg').textContent = 'Could not open: ' + err.message; }
    };
  });
}

// ---------- bar ----------
$('addBtn').onclick = () => openAdd();
$('modBtn').onclick = openModules;
$('exportBtn').onclick = openExport;
$('checkBtn').onclick = openCheck;
$('undoBtn').onclick = undo;
$('lockBtn').onclick = () => {
  locked = !locked; $('lockBtn').setAttribute('aria-pressed', locked); $('lockBtn').textContent = locked ? 'Edit' : 'Play';
  armed = null; cands = []; sel = null;
  if (!locked) { stopSim(); sndStop(); vals.clear(); mem.clear(); }
  const loud = locked && sndBuild();
  if (loud) sndPower(true);
  render(); status(!locked ? 'Editing.' : loud ? 'Playing with sound (quiet, limited). Tap the speaker box to mute. On iPhone, silent mode mutes it.' : 'Playing: tap toggles and buttons, drag sliders, dials and numbers. Values show beside each box.');
};
$('title').onchange = () => { state.title = $('title').value.trim() || 'Untitled patch'; commit('Renamed the patch.'); };
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.target.closest('input,textarea')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
  if (e.key === 'Escape') { closeSheet(); armed = null; cands = []; render(); }
  if ((e.key === 'Backspace' || e.key === 'Delete') && sel?.type === 'nodes' && !e.target.closest('input,textarea')) { e.preventDefault(); deleteSelected(); }
});
$('viewSeg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b && (b.dataset.v === 'face') !== faceView) setFace(b.dataset.v === 'face'); };
$('faceBar').addEventListener('click', faceBarClick);
$('faceBar').addEventListener('change', (e) => { if (e.target.matches('#fW,#fH')) faceBarSize(e); });
$('multiDel').onclick = deleteSelected;
$('multiClear').onclick = () => { sel = null; render(); status(''); };
let touched = false;
$('stage').addEventListener('pointerdown', () => { touched = true; }, { capture: true });
const ro = new ResizeObserver(() => (touched ? applyView() : fit())); ro.observe($('stage'));

render(); fit();
status(state.desc || 'Ready.');
