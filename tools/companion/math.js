// ---------- Math tab: one representative 0 to 100 slider with every range rule drawn on it ----------
// Order of work: hold -> buffer -> curve -> output range -> steps -> cap -> smoothing. Same order as the Max chain it builds.
const MKEY = 'field-companion-math-v1';
const MDEF = { mode: 'range', x: 50, hold: { on: false, from: 40, to: 60 }, buffer: { on: false, lo: 5, hi: 5 }, curve: { on: false, exp: 2 },
  scale: { on: false, lo: 0, hi: 100 }, steps: { on: false, size: 10 }, cap: { on: false, lo: 0, hi: 100 }, smooth: { on: false, ms: 50 },
  xf: { law: 'equal', x: 0, depth: 25 } };
const STAGES = [
  ['hold', 'Hold range', 'var(--hold)', 'Input inside this range stays where it entered.'],
  ['buffer', 'Buffer', 'var(--buffer)', 'Dead zones at each end: the first and last bit of travel do nothing.'],
  ['curve', 'Curve', 'var(--curve)', 'Above 1 is gentle at the start (good for Hz and gain); below 1 is quick at the start.'],
  ['scale', 'Output range', 'var(--scale)', 'Where 0 and 100 land. Flip them to reverse.'],
  ['steps', 'Steps', 'var(--steps)', 'Snaps the output to multiples of this.'],
  ['cap', 'Cap', 'var(--cap)', 'Never lower or higher than these.'],
  ['smooth', 'Smoothing', 'var(--smooth)', 'Glides to each new value over this many milliseconds.'],
];
const FIELDS = { hold: [['from', 'from'], ['to', 'to']], buffer: [['lo', 'low %'], ['hi', 'high %']], curve: [['exp', 'power']], scale: [['lo', '0 →'], ['hi', '100 →']], steps: [['size', 'step']], cap: [['lo', 'min'], ['hi', 'max']], smooth: [['ms', 'ms']] };
const PRESETS = {
  Blank: structuredClone(MDEF),
  'Crossfade A and B': { mode: 'xfade' },
  'Range and cap': { buffer: { on: true, lo: 5, hi: 5 }, curve: { on: false, exp: 2 }, scale: { on: true, lo: 10000, hi: 13000 }, steps: { on: false, size: 250 }, cap: { on: true, lo: 10000, hi: 12000 }, hold: { on: false, from: 40, to: 60 }, smooth: { on: true, ms: 120 } },
  'Cutoff dial': { buffer: { on: true, lo: 2, hi: 2 }, curve: { on: true, exp: 3 }, scale: { on: true, lo: 20, hi: 20000 }, steps: { on: false, size: 1 }, cap: { on: false, lo: 20, hi: 20000 }, hold: { on: false, from: 40, to: 60 }, smooth: { on: true, ms: 40 } },
  'Stepped notes': { buffer: { on: false, lo: 0, hi: 0 }, curve: { on: false, exp: 1 }, scale: { on: true, lo: 48, hi: 72 }, steps: { on: true, size: 1 }, cap: { on: false, lo: 48, hi: 72 }, hold: { on: false, from: 40, to: 60 }, smooth: { on: false, ms: 0 } },
  'Gain, dead start': { buffer: { on: true, lo: 10, hi: 0 }, curve: { on: true, exp: 2 }, scale: { on: true, lo: 0, hi: 1 }, steps: { on: false, size: 0.1 }, cap: { on: true, lo: 0, hi: 0.8 }, hold: { on: false, from: 40, to: 60 }, smooth: { on: true, ms: 20 } },
  'Centre detent': { buffer: { on: false, lo: 0, hi: 0 }, curve: { on: false, exp: 1 }, scale: { on: true, lo: -1, hi: 1 }, steps: { on: false, size: 0.1 }, cap: { on: false, lo: -1, hi: 1 }, hold: { on: true, from: 45, to: 55 }, smooth: { on: true, ms: 60 } },
};
let M;
try { const saved = JSON.parse(localStorage.getItem(MKEY)); M = { ...structuredClone(MDEF), ...(saved || {}) }; M.xf = { ...MDEF.xf, ...(M.xf || {}) }; } catch { M = structuredClone(MDEF); }
const saveM = () => { try { localStorage.setItem(MKEY, JSON.stringify(M)); } catch {} };
const fl = (v) => (Number.isInteger(v) ? v + '.' : String(+v.toFixed(6)));
const nice = (v) => { const a = Math.abs(v); return a >= 1000 ? Math.round(v).toLocaleString('en-AU') : a >= 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 1000) / 1000); };

// The whole rule set as one function of the input (0 to 100).
function mapX(x, { cap = true } = {}) {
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
const outLo = () => (M.scale.on ? Math.min(M.scale.lo, M.scale.hi) : 0), outHi = () => (M.scale.on ? Math.max(M.scale.lo, M.scale.hi) : 100);
// Input spans where each rule is in charge, for colouring the slider.
function zones() {
  const z = [];
  if (M.buffer.on) { if (M.buffer.lo > 0) z.push(['buffer', 0, M.buffer.lo]); if (M.buffer.hi > 0) z.push(['buffer', 100 - M.buffer.hi, 100]); }
  if (M.hold.on) z.push(['hold', Math.min(M.hold.from, M.hold.to), Math.max(M.hold.from, M.hold.to)]);
  if (M.cap.on) { let s = null; for (let x = 0; x <= 100.001; x += 0.25) { const capped = mapX(x) !== mapX(x, { cap: false }); if (capped && s === null) s = x; if ((!capped || x > 99.9) && s !== null) { z.push(['cap', s, capped ? 100 : x]); s = null; } } }
  return z;
}
function stepTicks() {
  if (!M.steps.on) return [];
  const t = []; let prev = mapX(0);
  for (let x = 0.1; x <= 100; x += 0.1) { const v = mapX(x); if (v !== prev) { t.push(x); prev = v; } if (t.length > 80) return null; }
  return t;
}

// ---------- drawing ----------
const hatch = (id, col) => `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${col}" opacity=".18"/><line x1="0" y1="0" x2="0" y2="6" stroke="${col}" stroke-width="2"/></pattern>`;
const DEFS = `<defs>${hatch('hB', 'var(--buffer)')}${hatch('hC', 'var(--cap)')}</defs>`;
function drawSlider() {
  const svgEl = $('mSlider'), w = svgEl.clientWidth || 340, L = 14, R = w - 14, X = (x) => L + (R - L) * x / 100, y0 = 46, th = 30;
  let h = DEFS + `<rect x="${L}" y="${y0}" width="${R - L}" height="${th}" rx="3" fill="var(--sheet)" stroke="var(--ink3)"/>`;
  for (const [k, a, b] of zones()) h += `<rect x="${X(a)}" y="${y0}" width="${Math.max(1, X(b) - X(a))}" height="${th}" fill="${k === 'hold' ? 'var(--hold)' : k === 'cap' ? 'url(#hC)' : 'url(#hB)'}" opacity="${k === 'hold' ? 0.35 : 1}"/>`;
  const ticks = stepTicks();
  if (ticks) for (const x of ticks) h += `<line x1="${X(x)}" y1="${y0 + th - 9}" x2="${X(x)}" y2="${y0 + th}" stroke="var(--steps)" stroke-width="1.5"/>`;
  h += `<rect x="${L}" y="${y0}" width="${X(M.x) - L}" height="4" fill="var(--scale)"/>`;
  for (const x of [0, 25, 50, 75, 100]) {
    const an = x === 0 ? 'start' : x === 100 ? 'end' : 'middle', lx = x === 0 ? L : x === 100 ? R : X(x);
    h += `<text x="${lx}" y="${y0 + th + 18}" text-anchor="${an}" class="mt">${x}</text>`;
    h += `<text x="${lx}" y="${y0 - 10}" text-anchor="${an}" class="mt mo">${nice(mapX(x))}</text>`;
  }
  
  h += `<g transform="translate(${X(M.x)} 0)"><line y1="${y0 - 6}" y2="${y0 + th + 6}" stroke="var(--ink)" stroke-width="2"/><rect x="-9" y="${y0 + 4}" width="18" height="${th - 8}" rx="3" fill="var(--ink)"/></g>`;
  svgEl.setAttribute('viewBox', `0 0 ${w} 130`); svgEl.innerHTML = h;
  $('mNote').textContent = ticks === null ? 'Steps are too fine to draw as ticks on the slider; the curve below shows them.' : '';
}
function drawCurve() {
  const svgEl = $('mCurve'), w = svgEl.clientWidth || 340, hgt = 190, L = 44, R = w - 12, T = 12, B = hgt - 26;
  const lo = outLo(), hi = outHi(), X = (x) => L + (R - L) * x / 100, Y = (v) => B - (B - T) * ((v - lo) / ((hi - lo) || 1));
  let h = DEFS;
  for (const [k, a, b] of zones()) h += `<rect x="${X(a)}" y="${T}" width="${Math.max(1, X(b) - X(a))}" height="${B - T}" fill="${k === 'hold' ? 'var(--hold)' : k === 'cap' ? 'url(#hC)' : 'url(#hB)'}" opacity="${k === 'hold' ? 0.18 : 0.6}"/>`;
  if (M.cap.on) for (const c of [M.cap.lo, M.cap.hi]) if (c > lo && c < hi) h += `<line x1="${L}" x2="${R}" y1="${Y(c)}" y2="${Y(c)}" stroke="var(--cap)" stroke-dasharray="4 3"/><text x="${R}" y="${Y(c) - 4}" text-anchor="end" class="mt" fill="var(--cap)">cap ${nice(c)}</text>`;
  h += `<line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="var(--rule)"/><line x1="${L}" y1="${T}" x2="${L}" y2="${B}" stroke="var(--rule)"/>`;
  h += `<line x1="${X(0)}" y1="${Y(M.scale.on ? M.scale.lo : 0)}" x2="${X(100)}" y2="${Y(M.scale.on ? M.scale.hi : 100)}" stroke="var(--ink3)" stroke-dasharray="2 4"/>`;
  let d = ''; for (let x = 0; x <= 100; x += 0.25) d += (d ? ' L' : 'M') + `${X(x).toFixed(1)} ${Y(mapX(x)).toFixed(1)}`;
  h += `<path d="${d}" fill="none" stroke="var(--scale)" stroke-width="2.2" stroke-linejoin="round"/>`;
  h += `<circle cx="${X(M.x)}" cy="${Y(mapX(M.x))}" r="5" fill="var(--ink)"/>`;
  h += `<text x="${L - 6}" y="${T + 9}" text-anchor="end" class="mt">${nice(hi)}</text><text x="${L - 6}" y="${B}" text-anchor="end" class="mt">${nice(lo)}</text>`;
  h += `<text x="${L}" y="${B + 16}" class="mt">0</text><text x="${R}" y="${B + 16}" text-anchor="end" class="mt">100 in</text><text x="${(L + R) / 2}" y="${B + 16}" text-anchor="middle" class="mt">dotted: a plain straight map</text>`;
  svgEl.setAttribute('viewBox', `0 0 ${w} ${hgt}`); svgEl.innerHTML = h;
}
let lastOut = mapX(M.x), fromOut = mapX(M.x > 50 ? M.x - 30 : M.x + 30), shown = lastOut, glideT0 = 0, glideTimer = null;
function drawSmooth() {
  const svgEl = $('mSmooth'), w = svgEl.clientWidth || 340, hgt = 120, L = 44, R = w - 12, T = 14, B = hgt - 24;
  const ms = M.smooth.on ? Math.max(0, M.smooth.ms) : 0, span = Math.max(100, ms * 1.6), a = fromOut, b = lastOut;
  const lo = Math.min(a, b), hi = Math.max(a, b), pad = (hi - lo) * 0.15 || 1;
  const X = (t) => L + (R - L) * t / span, Y = (v) => B - (B - T) * ((v - (lo - pad)) / ((hi - lo) + 2 * pad));
  let h = `<line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="var(--rule)"/>`;
  h += `<path d="M${L} ${Y(a)} H${X(0) + 0.1} V${Y(b)} H${R}" fill="none" stroke="var(--ink3)" stroke-dasharray="3 3"/>`;
  h += `<path d="M${L} ${Y(a)} L${X(ms)} ${Y(b)} H${R}" fill="none" stroke="var(--smooth)" stroke-width="2.4" stroke-linejoin="round"/>`;
  h += `<text x="${L - 6}" y="${Y(a) + 4}" text-anchor="end" class="mt">${nice(a)}</text><text x="${L - 6}" y="${Y(b) + 4}" text-anchor="end" class="mt">${nice(b)}</text>`;
  h += `<text x="${X(ms)}" y="${B + 16}" text-anchor="middle" class="mt" fill="var(--smooth)">${ms} ms</text><text x="${R}" y="${B + 16}" text-anchor="end" class="mt">time</text>`;
  svgEl.setAttribute('viewBox', `0 0 ${w} ${hgt}`); svgEl.innerHTML = h;
}
function readout() { $('mIn').textContent = nice(M.x); $('mOut').textContent = nice(shown); }
function glideTo(v) {
  if (v === lastOut) return;
  fromOut = shown; lastOut = v; glideT0 = performance.now(); clearInterval(glideTimer);
  const ms = M.smooth.on ? M.smooth.ms : 0;
  if (ms <= 0) { shown = v; readout(); return; }
  glideTimer = setInterval(() => { const k = Math.min(1, (performance.now() - glideT0) / ms); shown = fromOut + (lastOut - fromOut) * k; readout(); if (k >= 1) clearInterval(glideTimer); }, 16);
}
function chain() {
  const c = [['flonum', 'flonum', 'Input 0 to 100']];
  c.push(M.buffer.on ? ['zmap', `zmap ${M.buffer.lo} ${100 - M.buffer.hi} 0. 1.`, 'Buffer'] : ['scale', 'scale 0. 100. 0. 1.', 'To 0 to 1']);
  if (M.curve.on) c.push(['expr', `expr pow($f1, ${fl(M.curve.exp)})`, 'Curve']);
  c.push(M.scale.on ? ['scale', `scale 0. 1. ${fl(M.scale.lo)} ${fl(M.scale.hi)}`, 'Output range'] : ['*', '* 100.', 'Back to 0 to 100']);
  if (M.steps.on) c.push(['expr', `expr floor($f1 / ${fl(M.steps.size)} + 0.5) * ${fl(M.steps.size)}`, 'Steps']);
  if (M.cap.on) c.push(['clip', `clip ${fl(Math.min(M.cap.lo, M.cap.hi))} ${fl(Math.max(M.cap.lo, M.cap.hi))}`, 'Cap']);
  if (M.smooth.on) c.push(['pack', `pack 0. ${M.smooth.ms}`, 'Value and glide'], ['line~', 'line~', 'Smooth']);
  return c;
}
function drawChain() {
  $('mChain').textContent = chain().map(([, s]) => `[${s}]`).join('\n  ↓\n') + (M.hold.on ? `\n\nHold ${M.hold.from} to ${M.hold.to}: no single Max box. Build it with [split ${M.hold.from} ${M.hold.to}] into a stored value; added as an idea.` : '');
}
function mathAll() { const x = M.mode === 'xfade'; $('mG').hidden = x; $('mX').hidden = !x; document.querySelectorAll('#mPresets [data-p]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.p === (x ? 'Crossfade A and B' : M.preset || 'Blank'))); if (x) return drawXfade(); drawSlider(); drawCurve(); drawSmooth(); drawChain(); readout(); }
function mathControls() {
  $('mStages').innerHTML = STAGES.map(([k, name, col, help]) => `<div class="mrow ${M[k].on ? '' : 'off'}">
    <label class="mhead"><input type="checkbox" data-on="${k}" ${M[k].on ? 'checked' : ''}><i style="background:${col}"></i><b>${name}</b></label>
    <span class="mfields">${FIELDS[k].map(([f, lab]) => `<label>${lab}<input type="number" inputmode="decimal" step="any" data-k="${k}" data-f="${f}" value="${M[k][f]}"></label>`).join('')}</span>
    <small>${help}</small></div>`).join('');
  $('mPresets').innerHTML = Object.keys(PRESETS).map((p) => `<button data-p="${esc(p)}">${esc(p)}</button>`).join('');
}
function mathChanged() { if (M.mode !== 'range') return mathAll(); saveM(); clearInterval(glideTimer); lastOut = shown = mapX(M.x); fromOut = mapX(M.x > 50 ? M.x - 30 : M.x + 30); mathAll(); }
function initMath() {
  mathControls();
  $('mStages').addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.on) { M[t.dataset.on].on = t.checked; t.closest('.mrow').classList.toggle('off', !t.checked); }
    if (t.dataset.k && t.value !== '' && Number.isFinite(+t.value)) M[t.dataset.k][t.dataset.f] = +t.value;
    mathChanged();
  });
  $('mStages').addEventListener('input', (e) => { const t = e.target; if (t.dataset.k && t.value !== '' && Number.isFinite(+t.value)) { M[t.dataset.k][t.dataset.f] = +t.value; mathChanged(); } });
  $('mPresets').onclick = (e) => { const p = e.target.closest('[data-p]'); if (!p) return; const pr = PRESETS[p.dataset.p]; if (pr.mode === 'xfade') { M.mode = 'xfade'; saveM(); mathAll(); return; } M = { ...structuredClone(MDEF), ...structuredClone(pr), mode: 'range', preset: p.dataset.p, x: M.x, xf: M.xf }; mathControls(); mathChanged(); };
  const sl = $('mSlider');
  const setX = (e) => { const r = sl.getBoundingClientRect(); M.x = Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width * sl.viewBox.baseVal.width - 14) / (sl.viewBox.baseVal.width - 28) * 100)) * 10) / 10; glideTo(mapX(M.x)); drawSlider(); drawCurve(); drawSmooth(); readout(); };
  sl.addEventListener('pointerdown', (e) => { try { sl.setPointerCapture(e.pointerId); } catch {} sl.dataset.drag = '1'; setX(e); });
  sl.addEventListener('pointermove', (e) => { if (sl.dataset.drag) setX(e); });
  const up = () => { if (sl.dataset.drag) { delete sl.dataset.drag; saveM(); } };
  sl.addEventListener('pointerup', up); sl.addEventListener('pointercancel', up);
  sl.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); M.x = Math.max(0, Math.min(100, M.x + d * (e.shiftKey ? 10 : 1))); mathChanged(); } });
  $('mCopy').onclick = async () => { try { await navigator.clipboard.writeText($('mChain').textContent); $('mMsg').textContent = 'Copied.'; } catch { $('mMsg').textContent = 'Copy was blocked: select the text instead.'; } };
  $('mAdd').onclick = () => {
    const c = chain(), x0 = state.nodes.length ? Math.max(...state.nodes.map((n) => n.x + W(n))) + 60 : 20, y0 = state.nodes.length ? Math.max(5, Math.min(...state.nodes.map((n) => n.y))) : 10;
    const made = c.map(([ref, syntax, name], k) => add(ref, x0, y0 + k * 65, name, syntax));
    for (let k = 1; k < made.length; k++) state.edges.push({ a: made[k - 1].id, o: 0, b: made[k].id, i: 0, on: true });
    if (M.hold.on) add('idea', x0 + 200, y0 + 65, `Hold ${M.hold.from} to ${M.hold.to}`, `hold ${M.hold.from} to ${M.hold.to} with split`);
    commit(`Added the math chain: ${made.length} boxes.`); showTab('patch'); Object.assign(view, { x: 16 - x0 * view.z, y: 16 - y0 * view.z }); applyView();
  };
  new ResizeObserver(() => { if (!$('math').hidden) mathAll(); }).observe($('math'));
  initXfade();
}
function showTab(t) {
  const m = t === 'math', c = t === 'console', pt = !m && !c;
  $('math').hidden = !m; $('console').hidden = !c; for (const id of ['stage', 'status']) $(id).hidden = !pt; document.querySelector('.bar').hidden = !pt;
  $('title').hidden = !pt; $('checkBtn').hidden = !pt;
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === t));
  if (m) mathAll(); else if (c) consoleAll(); else render();
}
document.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); };

// ---------- Example: crossfade A and B from one bipolar dial (-100 to 100) ----------
const LAWS = {
  cut: ['Hard cut at 0', (x) => [Math.max(0, -x) / 100, Math.max(0, x) / 100],
    'Each level only lives on its own half, so both reach 0 at the centre: a hole in the middle.'],
  invert: ['Inverted ±', (x) => [-x / 100, x / 100],
    'Inverting only mirrors the line. Both still pivot through 0 at the centre, and the "negative level" half is silent (or flips the phase). Same hole.'],
  linear: ['Linear blend', (x) => [(100 - x) / 200, (100 + x) / 200],
    'Shift the pivot: A = 50 − dial/2, B = 50 + dial/2. At the centre both are at half, and A + B always adds up to 1. Two different sounds can still dip a little in loudness at the centre.'],
  equal: ['Equal power', (x) => { const t = (x + 100) / 200 * Math.PI / 2; return [Math.cos(t), Math.sin(t)]; },
    'The usual mixer crossfade: A = cos, B = sin of the dial position. At the centre both are at 0.707 (−3 dB), so the blend sounds equally loud all the way across.'],
};
const XCHAIN = {
  cut: [['clip -100. 0.', 'scale -100. 0. 1. 0.'], ['clip 0. 100.', 'scale 0. 100. 0. 1.']],
  invert: [['* -1.', '/ 100.'], ['/ 100.']],
  linear: [['scale -100. 100. 1. 0.'], ['scale -100. 100. 0. 1.']],
  equal: [['expr cos(($f1 + 100.) / 200. * 1.570796)'], ['expr sin(($f1 + 100.) / 200. * 1.570796)']],
};
const lvl = (v) => { const r = Math.round(v * 1000) / 1000; return Number.isInteger(r) ? String(r) : r.toFixed(3); };
function xParts(t) { const r = []; for (const s of t) { const w = s.split(/\s+/)[0]; r.push([w === 'expr' ? 'expr' : w === 'clip' ? 'clip' : w === 'scale' ? 'scale' : w === '*' ? '*' : 'expr', w === '/' ? `expr $f1 / 100.` : s]); } return r; }
function drawXfade() {
  const X0 = M.xf, law = LAWS[X0.law], [a, b] = law[1](X0.x), dep = Math.max(0, Math.min(100, +X0.depth || 0));
  $('xLaws').innerHTML = Object.entries(LAWS).map(([k, l]) => `<button data-law="${k}" aria-pressed="${k === X0.law}">${l[0]}</button>`).join('');
  $('xWhy').textContent = law[2];
  $('xIn').textContent = Math.round(X0.x); $('xA').textContent = lvl(a); $('xB').textContent = lvl(b);
  // slider -100..100 with the mod band
  let sv = $('xSlider'), w = sv.clientWidth || 340, L = 14, R = w - 14, P = (x) => L + (R - L) * (x + 100) / 200, y0 = 46, th = 30;
  const lo = Math.max(-100, X0.x - dep), hi = Math.min(100, X0.x + dep);
  let h = `<rect x="${L}" y="${y0}" width="${R - L}" height="${th}" rx="3" fill="var(--sheet)" stroke="var(--ink3)"/>`;
  h += `<rect x="${P(-100)}" y="${y0}" width="${(R - L) / 2}" height="5" fill="var(--xa)" opacity=".7"/><rect x="${P(0)}" y="${y0 + th - 5}" width="${(R - L) / 2}" height="5" fill="var(--xb)" opacity=".7"/>`;
  if (dep) h += `<rect x="${P(lo)}" y="${y0}" width="${P(hi) - P(lo)}" height="${th}" fill="var(--hold)" opacity=".28"/>`;
  h += `<line x1="${P(0)}" y1="${y0 - 4}" x2="${P(0)}" y2="${y0 + th + 4}" stroke="var(--ink3)" stroke-dasharray="2 2"/>`;
  for (const x of [-100, -50, 0, 50, 100]) { const an = x === -100 ? 'start' : x === 100 ? 'end' : 'middle', lx = x === -100 ? L : x === 100 ? R : P(x); const [la, lb] = law[1](x);
    h += `<text x="${lx}" y="${y0 + th + 18}" text-anchor="${an}" class="mt">${x === 0 ? '0 home' : x}</text><text x="${lx}" y="${y0 - 10}" text-anchor="${an}" class="mt"><tspan fill="var(--xa)">${lvl(la)}</tspan> <tspan fill="var(--xb)">${lvl(lb)}</tspan></text>`; }
  h += `<g transform="translate(${P(X0.x)} 0)"><line y1="${y0 - 6}" y2="${y0 + th + 6}" stroke="var(--ink)" stroke-width="2"/><rect x="-9" y="${y0 + 4}" width="18" height="${th - 8}" rx="3" fill="var(--ink)"/></g>`;
  sv.setAttribute('viewBox', `0 0 ${w} 130`); sv.innerHTML = h;
  // swing readout under modulation
  let aMin = 9, aMax = -9, bMin = 9, bMax = -9; for (let x = lo; x <= hi + 1e-9; x += 0.5) { const [p, q] = law[1](x); aMin = Math.min(aMin, p); aMax = Math.max(aMax, p); bMin = Math.min(bMin, q); bMax = Math.max(bMax, q); }
  $('xSwing').textContent = dep ? `Mod sweeps the dial ${Math.round(lo)} to ${Math.round(hi)}: A ${lvl(aMin)}–${lvl(aMax)}, B ${lvl(bMin)}–${lvl(bMax)}.` : 'No modulation.';
  // graph
  sv = $('xGraph'); w = sv.clientWidth || 340; const hg = 200, GL = 40, GR = w - 12, T = 12, B = hg - 26, neg = X0.law === 'invert', yLo = neg ? -1 : 0, yHi = 1.05;
  const GX = (x) => GL + (GR - GL) * (x + 100) / 200, GY = (v) => B - (B - T) * (v - yLo) / (yHi - yLo);
  h = dep ? `<rect x="${GX(lo)}" y="${T}" width="${GX(hi) - GX(lo)}" height="${B - T}" fill="var(--hold)" opacity=".15"/>` : '';
  h += `<line x1="${GL}" x2="${GR}" y1="${GY(0)}" y2="${GY(0)}" stroke="var(--rule)"/><line x1="${GX(0)}" x2="${GX(0)}" y1="${T}" y2="${B}" stroke="var(--rule)" stroke-dasharray="2 3"/>`;
  if (neg) h += `<rect x="${GL}" y="${GY(0)}" width="${GR - GL}" height="${GY(-1) - GY(0)}" fill="var(--cap)" opacity=".07"/><text x="${GR}" y="${GY(-1) + 14}" text-anchor="end" class="mt" fill="var(--cap)">below 0: silent or phase-flipped</text>`;
  let da = '', db = '', dl = '';
  for (let x = -100; x <= 100; x += 1) { const [p, q] = law[1](x), loud = Math.sqrt(Math.max(0, p) ** 2 + Math.max(0, q) ** 2);
    da += (da ? ' L' : 'M') + `${GX(x).toFixed(1)} ${GY(p).toFixed(1)}`; db += (db ? ' L' : 'M') + `${GX(x).toFixed(1)} ${GY(q).toFixed(1)}`; dl += (dl ? ' L' : 'M') + `${GX(x).toFixed(1)} ${GY(Math.min(loud, yHi)).toFixed(1)}`; }
  h += `<path d="${dl}" fill="none" stroke="var(--ink3)" stroke-width="1.6" stroke-dasharray="2 4"/><path d="${da}" fill="none" stroke="var(--xa)" stroke-width="2.4"/><path d="${db}" fill="none" stroke="var(--xb)" stroke-width="2.4"/>`;
  h += `<circle cx="${GX(X0.x)}" cy="${GY(a)}" r="5" fill="var(--xa)"/><circle cx="${GX(X0.x)}" cy="${GY(b)}" r="5" fill="var(--xb)"/>`;
  h += `<text x="${GL - 6}" y="${GY(1) + 4}" text-anchor="end" class="mt">1</text><text x="${GL - 6}" y="${GY(0) + 4}" text-anchor="end" class="mt">0</text>${neg ? `<text x="${GL - 6}" y="${GY(-1) + 4}" text-anchor="end" class="mt">−1</text>` : ''}`;
  h += `<text x="${GL}" y="${B + 16}" class="mt">−100 all A</text><text x="${GX(0)}" y="${B + 16}" text-anchor="middle" class="mt">0</text><text x="${GR}" y="${B + 16}" text-anchor="end" class="mt">all B 100</text>`;
  sv.setAttribute('viewBox', `0 0 ${w} ${hg}`); sv.innerHTML = h;
  const c = XCHAIN[X0.law];
  $('xChain').textContent = `[flonum]  dial −100 to 100\n  ├─ A: ${c[0].map((t) => `[${t}]`).join(' → ')} → [pack 0. 20] → [line~] → [*~] right inlet\n  └─ B: ${c[1].map((t) => `[${t}]`).join(' → ')} → [pack 0. 20] → [line~] → [*~] right inlet\n\nWire your A sound and B sound into the left inlets of the two [*~].`;
}
function initXfade() {
  $('xLaws').onclick = (e) => { const b = e.target.closest('[data-law]'); if (b) { M.xf.law = b.dataset.law; saveM(); drawXfade(); } };
  $('xDepth').value = M.xf.depth;
  $('xDepth').oninput = () => { if ($('xDepth').value !== '' && Number.isFinite(+$('xDepth').value)) { M.xf.depth = +$('xDepth').value; saveM(); drawXfade(); } };
  const sv = $('xSlider');
  const setX = (e) => { const r = sv.getBoundingClientRect(), vw = sv.viewBox.baseVal.width || r.width; M.xf.x = Math.round(Math.max(-100, Math.min(100, (((e.clientX - r.left) / r.width * vw - 14) / (vw - 28)) * 200 - 100))); if (Math.abs(M.xf.x) <= 2) M.xf.x = 0; drawXfade(); };
  sv.addEventListener('pointerdown', (e) => { try { sv.setPointerCapture(e.pointerId); } catch {} sv.dataset.drag = '1'; setX(e); });
  sv.addEventListener('pointermove', (e) => { if (sv.dataset.drag) setX(e); });
  const up = () => { if (sv.dataset.drag) { delete sv.dataset.drag; saveM(); } };
  sv.addEventListener('pointerup', up); sv.addEventListener('pointercancel', up);
  sv.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); M.xf.x = Math.max(-100, Math.min(100, M.xf.x + d * (e.shiftKey ? 10 : 1))); saveM(); drawXfade(); } });
  $('xCopy').onclick = async () => { try { await navigator.clipboard.writeText($('xChain').textContent); $('xMsg').textContent = 'Copied.'; } catch { $('xMsg').textContent = 'Copy was blocked: select the text instead.'; } };
  $('xAdd').onclick = () => {
    const c = XCHAIN[M.xf.law], x0 = state.nodes.length ? Math.max(...state.nodes.map((n) => n.x + W(n))) + 60 : 20, y0 = state.nodes.length ? Math.max(5, Math.min(...state.nodes.map((n) => n.y))) : 10;
    const dial = add('flonum', x0 + 90, y0, 'Blend -100 to 100', 'flonum');
    const side = (list, dx, tag) => { let prev = dial, y = y0 + 65;
      for (const [ref, syntax] of [...xParts(list), ['pack', 'pack 0. 20'], ['line~', 'line~']]) { const n = add(ref, x0 + dx, y, ref === 'pack' ? `${tag} level and glide` : ref === 'line~' ? `${tag} glide` : `${tag} level`, syntax); state.edges.push({ a: prev.id, o: 0, b: n.id, i: 0, on: true }); prev = n; y += 65; }
      const g = add('*~', x0 + dx, y, `${tag} gain`, '*~'); state.edges.push({ a: prev.id, o: 0, b: g.id, i: 1, on: true }); };
    side(c[0], 0, 'A'); side(c[1], 220, 'B');
    commit(`Added the ${LAWS[M.xf.law][0].toLowerCase()} crossfade. Wire your A and B sounds into the two gain boxes.`); showTab('patch'); Object.assign(view, { x: 16 - x0 * view.z, y: 16 - y0 * view.z }); applyView();
  };
}
initMath();
