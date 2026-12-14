// ---------- Ranges on wires: what a value does on its way into an inlet, one number line per box ----------
// The maths is traceInto() in tools/lab/ranges.mjs. This draws it: each box's range as a line, thin guides
// from one line to the next (they cross where a range flips), hatching where a clip or zmap cuts values off,
// ticks for whole numbers, the inlet's useful range as a green band, and a probe you can drag.
const RV_W = 320, RV_ROW = 50;
const rvNice = (v) => { const a = Math.abs(v); return !Number.isFinite(v) ? '?' : a >= 1000 ? Math.round(v).toLocaleString('en-AU') : a >= 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 1000) / 1000); };
function rvRows(trace) {
  const rows = trace.stages.filter((s) => s.fn).map((s) => {
    let lo = s.lo, hi = s.hi;
    if (s.cut && s.into) { lo = Math.min(lo, s.into[0]); hi = Math.max(hi, s.into[1]); }
    return { s, lo, hi };
  });
  const w = trace.inlet?.want, last = trace.stages.filter((s) => s.fn).pop();
  if (w && last) rows.push({ inlet: true, s: last, lo: Math.min(last.lo, w.lo), hi: Math.max(last.hi, w.hi), want: w });
  for (const r of rows) { if (r.hi - r.lo < 1e-9) { r.lo -= 1; r.hi += 1; } const pad = (r.hi - r.lo) * 0.04; r.lo -= pad; r.hi += pad; }
  return rows;
}
const rvX = (r, v) => 14 + ((v - r.lo) / (r.hi - r.lo)) * (RV_W - 28);
function rangeSVG(trace, v) {
  const rows = rvRows(trace), H = rows.length * RV_ROW + 6, root = trace.stages[0];
  let h = `<defs><pattern id="rvH" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="var(--cap)" stroke-width="2"/></pattern></defs>`;
  const probe = [];
  rows.forEach((r, k) => {
    const y = k * RV_ROW + 30, s = r.s, n = s.n;
    const label = r.inlet ? `into ${trace.inlet.n.name}, inlet ${trace.inlet.i + 1}${r.want.unit ? ' (' + r.want.unit + ')' : ''}` : `${n.name} · [${n.syntax || n.ref}]`;
    h += `<text x="14" y="${y - 12}" class="rvl">${esc(label)}</text>`;
    if (r.inlet) {
      h += `<rect x="${rvX(r, r.want.lo)}" y="${y - 5}" width="${Math.max(1, rvX(r, r.want.hi) - rvX(r, r.want.lo))}" height="10" fill="var(--good)" opacity=".28"/>`;
      if (s.lo < r.want.lo) h += `<rect x="${rvX(r, s.lo)}" y="${y - 2}" width="${rvX(r, Math.min(s.hi, r.want.lo)) - rvX(r, s.lo)}" height="4" fill="var(--bad)"/>`;
      if (s.hi > r.want.hi) h += `<rect x="${rvX(r, Math.max(s.lo, r.want.hi))}" y="${y - 2}" width="${rvX(r, s.hi) - rvX(r, Math.max(s.lo, r.want.hi))}" height="4" fill="var(--bad)"/>`;
    }
    if (!r.inlet && s.cut && s.into) {
      if (s.into[0] < s.cut[0]) h += `<rect x="${rvX(r, s.into[0])}" y="${y - 6}" width="${rvX(r, s.cut[0]) - rvX(r, s.into[0])}" height="12" fill="url(#rvH)"/>`;
      if (s.into[1] > s.cut[1]) h += `<rect x="${rvX(r, s.cut[1])}" y="${y - 6}" width="${rvX(r, s.into[1]) - rvX(r, s.cut[1])}" height="12" fill="url(#rvH)"/>`;
    }
    h += `<line x1="14" y1="${y}" x2="${RV_W - 14}" y2="${y}" stroke="var(--rule)"/>`;
    h += `<line x1="${rvX(r, s.lo)}" y1="${y}" x2="${rvX(r, s.hi)}" y2="${y}" stroke="currentColor" stroke-width="2.5"/>`;
    if (s.whole && Math.abs(s.hi - s.lo) <= 40) for (let t = Math.ceil(Math.min(s.lo, s.hi)); t <= Math.max(s.lo, s.hi); t++) h += `<line x1="${rvX(r, t)}" y1="${y - 4}" x2="${rvX(r, t)}" y2="${y + 4}" stroke="var(--steps)"/>`;
    h += `<text x="${rvX(r, s.lo)}" y="${y + 15}" text-anchor="middle" class="rvn">${rvNice(s.lo)}</text><text x="${rvX(r, s.hi)}" y="${y + 15}" text-anchor="middle" class="rvn">${rvNice(s.hi)}</text>`;
    // guides from the previous line: where the root's two ends land here (they cross on a flip)
    if (k > 0 && !r.inlet) {
      const p = rows[k - 1], py = y - RV_ROW, ps = p.s;
      for (const e of [root.lo, root.hi]) h += `<line x1="${rvX(p, ps.fn(e))}" y1="${py + 4}" x2="${rvX(r, s.fn(e))}" y2="${y - 4}" stroke="var(--ink3)" stroke-dasharray="2 3"/>`;
      if (s.flips) h += `<text x="${RV_W - 14}" y="${y - 12}" text-anchor="end" class="rvl" fill="var(--maybe)">flips</text>`;
    }
    probe.push([rvX(r, s.fn(v)), y, s.fn(v)]);
  });
  h += `<polyline points="${probe.map(([x, y]) => `${x.toFixed(1)},${y}`).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="1.5"/>`;
  for (const [x, y, val] of probe) h += `<circle cx="${x}" cy="${y}" r="4" fill="var(--accent)"/><text x="${x}" y="${y - 6}" text-anchor="middle" class="rvp">${rvNice(val)}</text>`;
  return `<svg class="rvsvg" viewBox="0 0 ${RV_W} ${H}" width="100%" role="img" aria-label="How the value changes on its way in">${h}</svg>`;
}
// HTML for a wire or inlet, plus a bind(container) to hook up the probe.
function rangeView(trace) {
  if (!trace.stages.length) return { html: `<p class="muted">${esc(trace.reason)}</p>`, bind: () => {} };
  const root = trace.stages[0], v0 = (root.lo + root.hi) / 2, step = root.whole ? 1 : (root.hi - root.lo) / 200 || 0.01;
  const html = `<div class="rv"><label class="rvprobe">Probe <b>${esc(root.n.name)}</b> <input type="range" min="${root.lo}" max="${root.hi}" step="${step}" value="${root.whole ? Math.round(v0) : v0}"></label>
    <div class="rvpic">${rangeSVG(trace, root.whole ? Math.round(v0) : v0)}</div>${trace.reason ? `<p class="muted">${esc(trace.reason)}</p>` : ''}</div>`;
  return { html, bind: (c) => { const inp = c.querySelector('.rvprobe input'); if (inp) inp.oninput = () => { c.querySelector('.rvpic').innerHTML = rangeSVG(trace, +inp.value); }; } };
}
