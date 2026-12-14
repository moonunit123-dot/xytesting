// ---------- sound in Play mode ----------
// The browser's own audio engine (native code on its own thread) makes the waves. This file only builds
// Web Audio nodes that match the patch: sources, levels, mixing and the output. No effects: it is a sketchpad.
var SND = { ctx: null, on: false, io: new Map(), master: null, scopes: [], timer: null, keep: [] };
const SND_OUTS = new Set(['ezdac~', 'dac~', 'plugout~']);
const OSC_TYPE = { 'cycle~': 'sine', 'saw~': 'sawtooth', 'rect~': 'square', 'tri~': 'triangle', 'phasor~': 'sawtooth' };
const LEVEL = 0.25;   // master level when on; a limiter sits after it
const argN = (n, k, d) => { const w = words(n); return w[k] !== undefined && Number.isFinite(+w[k]) ? +w[k] : d; };
const sigEdge = (e) => { const A = node(e.a); return e.on !== false && A && A.on !== false && outs(A)[e.o]?.domain === 'signal'; };
const sigInto = (n, i) => state.edges.some((e) => e.b === n.id && e.i === i && sigEdge(e));
function sndCtx() {
  if (!SND.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; SND.ctx = new C(); }
  if (SND.ctx.state === 'suspended') SND.ctx.resume();
  return SND.ctx;
}
function sndNode(ac, n) {
  const now = () => ac.currentTime, glide = (prm, v) => { if (Number.isFinite(v)) prm.setTargetAtTime(v, now(), 0.005); };
  const konst = (v) => { const c = ac.createConstantSource(); c.offset.value = v; c.start(); SND.keep.push(c); return c; };
  if (OSC_TYPE[n.ref]) {
    const o = ac.createOscillator(); o.type = OSC_TYPE[n.ref]; o.frequency.value = sigInto(n, 0) ? 0 : argN(n, 0, n.ref === 'phasor~' ? 1 : 220); o.start(); SND.keep.push(o);
    let out = o;
    if (n.ref === 'phasor~') { out = ac.createGain(); const h = ac.createGain(); h.gain.value = 0.5; o.connect(h); h.connect(out); konst(0.5).connect(out); }
    return { in: [o.frequency], out, set: (i, v) => { if (i === 0) glide(o.frequency, parseFloat(v)); } };
  }
  if (n.ref === 'noise~') {
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = b; src.loop = true; src.start(); SND.keep.push(src); return { in: [], out: src };
  }
  if (n.ref === '*~') { const g = ac.createGain(); g.gain.value = sigInto(n, 1) ? 0 : argN(n, 0, 0); return { in: [g, g.gain], out: g, set: (i, v) => { if (i === 1) glide(g.gain, parseFloat(v)); } }; }
  if (n.ref === '+~') { const g = ac.createGain(), c = konst(argN(n, 0, 0)); c.connect(g); return { in: [g, g], out: g, set: (i, v) => { if (i === 1) glide(c.offset, parseFloat(v)); } }; }
  if (n.ref === 'line~' || n.ref === 'sig~') {
    const c = konst(argN(n, 0, 0));
    return { in: [c.offset], out: c, set: (i, v) => {
      if (i !== 0) return; const p = String(v).split(/\s+/).map(Number).filter(Number.isFinite); if (!p.length) return;
      const prm = c.offset, t0 = now(); prm.cancelScheduledValues(t0); prm.setValueAtTime(prm.value, t0);
      if (p.length === 1 || n.ref === 'sig~') return prm.setValueAtTime(p[0], t0);
      let t = t0; for (let k = 0; k + 1 < p.length; k += 2) { t += Math.max(0.001, p[k + 1] / 1000); prm.linearRampToValueAtTime(p[k], t); }
    } };
  }
  if (n.ref === 'adsr~') {
    const c = konst(0), [a, d, s, r] = [argN(n, 0, 10), argN(n, 1, 200), argN(n, 2, 0.6), argN(n, 3, 400)];
    return { in: [], out: c, set: (i, v) => {
      if (i !== 0) return; const x = parseFloat(v); if (!Number.isFinite(x)) return; const prm = c.offset, t = now();
      prm.cancelScheduledValues(t); prm.setValueAtTime(prm.value, t);
      if (x > 0) { prm.linearRampToValueAtTime(x, t + a / 1000); prm.linearRampToValueAtTime(x * s, t + (a + d) / 1000); } else prm.linearRampToValueAtTime(0, t + r / 1000);
    } };
  }
  if (n.ref === 'selector~') {
    const out = ac.createGain(), k = ins(n).length - 1, gs = Array.from({ length: k }, () => { const g = ac.createGain(); g.gain.value = 0; g.connect(out); return g; });
    const pick = (c) => gs.forEach((g, j) => g.gain.setTargetAtTime(j + 1 === c ? 1 : 0, now(), 0.003)); pick(argN(n, 1, 0));
    return { in: [null, ...gs], out, set: (i, v) => { if (i === 0) pick(Math.trunc(parseFloat(v)) || 0); } };
  }
  if (n.ref === 'lores~') {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = sigInto(n, 1) ? 0 : argN(n, 0, 1000); f.Q.value = 0.7 + argN(n, 1, 0.2) * 18;
    return { in: [f, f.frequency, null], out: f, set: (i, v) => { const x = parseFloat(v); if (i === 1) glide(f.frequency, x); if (i === 2) glide(f.Q, 0.7 + Math.max(0, Math.min(0.95, x)) * 18); } };
  }
  if (n.ref === 'scope~') { const an = ac.createAnalyser(); an.fftSize = 2048; SND.scopes.push([n.id, an]); return { in: [an, null], out: null }; }
  if (SND_OUTS.has(n.ref)) {
    const m = ac.createChannelMerger(2), L = ac.createGain(), R = ac.createGain(); L.connect(m, 0, 0); R.connect(m, 0, 1);
    if (!sigInto(n, 1)) L.connect(m, 0, 1);   // one wire in: play it in both ears
    m.connect(SND.master);
    return { in: [L, R], out: null, set: (i, v) => { if (i === 0 && n.ref === 'dac~') { if (v === 'start' || v === 1) sndPower(true); if (v === 'stop' || v === 0) sndPower(false); } } };
  }
  return null;
}
function sndBuild() {
  sndStop(); if (!state.nodes.some((n) => SND_OUTS.has(n.ref) && n.on !== false)) return false;
  const ac = sndCtx(); if (!ac) return false;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1; lim.connect(ac.destination);
  SND.master = ac.createGain(); SND.master.gain.value = 0; SND.master.connect(lim); SND.keep.push(lim);
  for (const n of state.nodes) if (n.on !== false) { const io = sndNode(ac, n); if (io) SND.io.set(n.id, io); }
  for (const e of state.edges) if (sigEdge(e)) { const A = SND.io.get(e.a), B = SND.io.get(e.b), to = B?.in[e.i]; if (A?.out && to) A.out.connect(to); }
  if (SND.scopes.length) SND.timer = setInterval(drawScopes, 60);
  return true;
}
function sndPower(on) {
  if (!SND.master) { if (!on || !sndBuild()) return; }
  SND.on = on; const ac = sndCtx(), go = () => SND.master?.gain.setTargetAtTime(SND.on ? LEVEL : 0, ac.currentTime, 0.03);
  if (ac.state === 'running') go(); else ac.resume().then(go);   // a new context starts suspended on phones
  render();
}
function sndToggle() { sndPower(!SND.on); status(SND.on ? 'Sound on.' : 'Sound off.'); }
function sndMsg(n, i, v) { SND.io.get(n.id)?.set?.(i, v); }
function sndStop() {
  clearInterval(SND.timer); SND.timer = null;
  if (SND.master) { try { SND.master.disconnect(); } catch {} }
  for (const s of SND.keep) { try { s.stop?.(); s.disconnect(); } catch {} }
  for (const io of SND.io.values()) { try { io.out?.disconnect(); } catch {} }
  SND.io.clear(); SND.keep = []; SND.scopes = []; SND.master = null; SND.on = false;
}
const scopeBuf = new Float32Array(2048);
function drawScopes() {
  for (const [id, an] of SND.scopes) {
    const n = node(id), path = n && document.querySelector(`.node[data-id="${id}"] .box svg path`); if (!path) continue;
    const [w, h] = UI_SIZE['scope~']; an.getFloatTimeDomainData(scopeBuf);
    let k0 = 0; for (let k = 1; k < 1024; k++) if (scopeBuf[k - 1] < 0 && scopeBuf[k] >= 0) { k0 = k; break; }   // steady picture: start on a rising zero
    let d = ''; for (let x = 0; x <= w; x += 2) { const y = scopeBuf[k0 + Math.floor(x / w * 600)] || 0; d += (d ? ' L' : 'M') + x + ' ' + (h / 2 - Math.max(-1, Math.min(1, y)) * (h / 2 - 8)).toFixed(1); }
    path.setAttribute('d', d);
  }
}
