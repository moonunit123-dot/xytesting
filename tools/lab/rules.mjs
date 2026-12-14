// Cable rules: how sensible is a connection, why, and what would fix it.
// Pure functions shared by the Lab (colours, snapping, suggestions) and the checker (Build).
//   rateCable(state, a, o, b, i)  -> { level: 'good' | 'maybe' | 'bad', reasons[], fixes[] }
//   suggestNext(node, outlet)     -> [{ ref, syntax, why }]  boxes worth adding after this outlet
// A fix is one of: { label, insert: {ref, syntax} }  put a box in the cable
//                  { label, retext: {id, syntax} }   change a box's text
//                  { label, swap: {id, ref, syntax} } replace a box with another object
import { entryOf, inletKind, sendsFloat, takesInt } from './library.mjs';

const args = (n) => n.syntax.trim().split(/\s+/).slice(1).map(Number);
const fmt = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(3)));

// What range of numbers comes out of an outlet, if we can tell. [min, max, isInt]
export function outRange(state, n, o, depth = 0) {
  if (!n || depth > 6) return null;
  const a = args(n);
  switch (n.ref) {
    case 'slider': case 'pictslider': return [0, 127, true];
    case 'toggle': return [0, 1, true];
    case 'random': return Number.isFinite(a[0]) ? [0, a[0] - 1, true] : null;
    case 'scale': case 'zmap': return a.length >= 4 && a.every(Number.isFinite) ? [Math.min(a[2], a[3]), Math.max(a[2], a[3]), !sendsFloat(n)] : null;
    case 'clip': return a.length >= 2 ? [a[0], a[1], !sendsFloat(n)] : null;
    case 'live.dial': return o === 1 ? [0, 1, false] : null;
    case 'number': case 'flonum': case 'int': case 'float': {
      // a number box passes on what it's fed; whole-number boxes drop the decimals
      const src = state.edges.find((e) => e.b === n.id && e.i === 0 && e.on !== false);
      const r = src && outRange(state, state.nodes.find((x) => x.id === src.a), src.o, depth + 1);
      if (!r) return null;
      return takesInt(n) ? [Math.trunc(r[0]), Math.trunc(r[1]), true] : r;
    }
    case '+': { const src = state.edges.find((e) => e.b === n.id && e.i === 0); const r = src && outRange(state, state.nodes.find((x) => x.id === src.a), src.o, depth + 1); return r && Number.isFinite(a[0]) ? [r[0] + a[0], r[1] + a[0], r[2]] : null; }
    case '*': { const src = state.edges.find((e) => e.b === n.id && e.i === 0); const r = src && outRange(state, state.nodes.find((x) => x.id === src.a), src.o, depth + 1); return r && Number.isFinite(a[0]) ? [r[0] * a[0], r[1] * a[0], r[2] && Number.isInteger(a[0])] : null; }
    default: return null;
  }
}

// What an inlet expects, where it matters. [min, max, unit, typical low, typical high]
export function inRange(n, i) {
  const map = {
    metro: { 1: [1, 60000, 'ms', 1000, 50] },
    'line~': { 1: [0, 60000, 'ms', 0, 500] },
    'lores~': { 1: [20, 20000, 'Hz', 200, 8000], 2: [0, 1, '', 0, 0.8] },
    '*~': { 1: [0, 1, 'gain', 0, 1] },
    'live.remote~': { 0: [0, 1, 'normalised', 0, 1] },
    'sig~': {},
  };
  return map[n.ref]?.[i] || null;
}

// Path from `from` to `to` along enabled cables? (for feedback loops)
function reaches(state, from, to, seen = new Set()) {
  if (from === to) return true;
  if (seen.has(from)) return false;
  seen.add(from);
  return state.edges.some((e) => e.a === from && e.on !== false && reaches(state, e.b, to, seen));
}

const upstreamScale = (state, n, depth = 0) => {
  if (!n || depth > 4) return null;
  if (n.ref === 'scale' || n.ref === 'zmap') return n;
  const src = state.edges.find((e) => e.b === n.id && e.i === 0);
  return src ? upstreamScale(state, state.nodes.find((x) => x.id === src.a), depth + 1) : null;
};

export function rateCable(state, a, o, b, i, { existing = false } = {}) {
  const reasons = [], fixes = [];
  let level = 'good';
  const worse = (l) => { if (l === 'bad' || (l === 'maybe' && level === 'good')) level = l; };
  if (!a || !b) return { level: 'bad', reasons: ['A box is missing.'], fixes };
  if (a.id === b.id) return { level: 'bad', reasons: ['A box cabled to itself.'], fixes };
  const ea = entryOf(a), eb = entryOf(b), out = ea.outputs[o], inp = eb.inputs[i];
  if (!out) return { level: 'bad', reasons: [`${a.name} has no outlet ${o + 1}.`], fixes };
  if (!inp) return { level: 'bad', reasons: [`${b.name} has no inlet ${i + 1}.`], fixes };
  if (!existing && state.edges.some((e) => e.a === a.id && e.o === o && e.b === b.id && e.i === i)) return { level: 'bad', reasons: ['That cable is already there.'], fixes };

  // 1. audio vs messages
  if (out.domain === 'signal' && inp.domain === 'message') {
    worse('bad'); reasons.push(`${a.name} sends audio; this inlet takes numbers.`);
    fixes.push({ label: 'Read the audio as numbers: add [snapshot~ 50]', insert: { ref: 'snapshot~', syntax: 'snapshot~ 50' } });
  }
  if (out.domain === 'message' && inp.domain === 'signal') {
    worse('bad'); reasons.push(`This inlet takes audio; ${a.name} sends numbers.`);
    fixes.push({ label: 'Smooth numbers into audio: add [line~]', insert: { ref: 'line~', syntax: 'line~' } }, { label: 'Hold numbers as audio: add [sig~]', insert: { ref: 'sig~', syntax: 'sig~' } });
  }
  if (level === 'bad') return { level, reasons, fixes };

  const kind = inletKind(inp, i);
  // 2. decimals into whole numbers
  if (i === 0 && sendsFloat(a) && takesInt(b)) {
    worse('maybe'); reasons.push(`${a.name} sends decimals; ${b.name} keeps whole numbers only, so 0.7 becomes 0.`);
    if (b.ref === 'number') fixes.push({ label: 'Swap it for a float box [flonum]', swap: { id: b.id, ref: 'flonum', syntax: 'flonum' } });
  }
  // 3. ranges
  const r = outRange(state, a, o), want = inRange(b, i);
  if (r && want) {
    const [lo, hi] = r, [min, max, unit, tLo, tHi] = want;
    const units = unit ? ' ' + unit : '';
    if (hi < min || lo > max) {
      worse('maybe'); reasons.push(`${a.name} gives ${fmt(lo)} to ${fmt(hi)}, but this inlet wants ${fmt(min)} to ${fmt(max)}${units}.`);
    } else if (hi - lo < (tLo > tHi ? tLo - tHi : tHi - tLo) / 20) {
      worse('maybe'); reasons.push(`${a.name} only moves ${fmt(lo)} to ${fmt(hi)}: a tiny part of the useful ${fmt(Math.min(tLo, tHi))} to ${fmt(Math.max(tLo, tHi))}${units}.`);
    } else if (lo < min || hi > max) {
      worse('maybe'); reasons.push(`${a.name} goes ${fmt(lo)} to ${fmt(hi)}, past this inlet's ${fmt(min)} to ${fmt(max)}${units}.`);
    }
    if (level === 'maybe') {
      const sc = upstreamScale(state, a);
      const target = `${fmt(tLo)}${Number.isInteger(tLo) ? '' : ''} ${fmt(tHi)}`;
      if (sc) { const p = sc.syntax.split(/\s+/); fixes.push({ label: `Change ${sc.name} to [${p[0]} ${p[1]} ${p[2]} ${target}]`, retext: { id: sc.id, syntax: `${p[0]} ${p[1]} ${p[2]} ${target}` } }); }
      else fixes.push({ label: `Add [scale ${fmt(lo)} ${fmt(hi)} ${target}]`, insert: { ref: 'scale', syntax: `scale ${fmt(lo)} ${fmt(hi)} ${target}` } });
    }
  }
  // 4. cold inlet with nothing on the hot one
  if (kind === 'cold' && out.domain !== 'signal' && !state.edges.some((e) => e.b === b.id && inletKind(eb.inputs[e.i] || { label: '', domain: 'message' }, e.i) === 'hot')) {
    worse('maybe'); reasons.push(`Inlet ${i + 1} is cold: ${b.name} stores this but won't send until something reaches its hot inlet.`);
  }
  // 5. feedback loop
  if (reaches(state, b.id, a.id)) { worse('maybe'); reasons.push('This makes a loop. Max can run out of stack unless something (like [deferlow] or a gate) breaks it.'); }

  if (level === 'good' && out.domain === 'signal') reasons.push('Audio flows into this inlet continuously.');
  else if (level === 'good') reasons.push(kind === 'hot' ? `Hot inlet: ${b.name} sends as soon as this arrives.` : kind === 'signal' ? 'Audio into an audio inlet.' : `Cold inlet: stored until ${b.name}'s hot inlet fires.`);
  return { level, reasons, fixes };
}

// Boxes worth adding after an outlet: shown as faded suggestions.
const NEXT = {
  pictslider: [['scale', 'scale 0 127 0. 1.', 'make x or y 0 to 1'], ['pack', 'pack 0 0', 'join x and y into one list'], ['number', 'number', 'see the value']],
  slider: [['scale', 'scale 0 127 0. 1.', 'make it 0 to 1'], ['number', 'number', 'see the value']],
  toggle: [['metro', 'metro 250', 'start a pulse'], ['gate', 'gate 1', 'open a gate']],
  metro: [['button', 'button', 'see the pulse'], ['random', 'random 12', 'a random number each pulse']],
  button: [['random', 'random 12', 'a random number'], ['metro', 'metro 250', 'start a pulse']],
  random: [['+', '+ 60', 'shift the range'], ['number', 'number', 'see the value']],
  scale: [['flonum', 'flonum', 'see the value'], ['pack', 'pack 0. 50', 'pair with a time for a ramp']],
  zmap: [['flonum', 'flonum', 'see the value'], ['pack', 'pack 0. 50', 'pair with a time for a ramp']],
  flonum: [['pack', 'pack 0. 50', 'pair with a time for a ramp'], ['scale', 'scale 0. 1. 0. 127.', 'change the range']],
  number: [['scale', 'scale 0 127 0. 1.', 'make it 0 to 1'], ['pack', 'pack 0 50', 'pair with a time']],
  pack: [['line~', 'line~', 'ramp it smoothly (audio)'], ['line', 'line 0.', 'ramp it (numbers)']],
  pak: [['print', 'print XY', 'log it'], ['unpack', 'unpack f f', 'split it again']],
  'line~': [['*~', '*~', 'use it as a level'], ['snapshot~', 'snapshot~ 50', 'watch it as numbers']],
  'live.dial': [['pack', 'pack 0. 50', 'pair with a time for a ramp'], ['scale', 'scale 0. 1. 20. 20000.', 'map to Hz']],
  'plugin~': [['*~', '*~ 0.5', 'set the level'], ['lores~', 'lores~ 1000. 0.2', 'filter it']],
  '*~': [['plugout~', 'plugout~', 'send it to Live'], ['ezdac~', 'ezdac~', 'hear it'], ['snapshot~', 'snapshot~ 50', 'watch the level']],
  'noise~': [['lores~', 'lores~ 1000. 0.2', 'filter it'], ['*~', '*~ 0.1', 'set the level']],
  '+~': [['*~', '*~ 0.5', 'set the level'], ['ezdac~', 'ezdac~', 'hear it']],
  'lores~': [['*~', '*~ 0.5', 'trim the level'], ['plugout~', 'plugout~', 'send it to Live']],
  udpreceive: [['route', 'route /xy', 'pick one address'], ['print', 'print OSC', 'log everything']],
  'saw~': [['*~', '*~ 0.2', 'set the level'], ['scope~', 'scope~', 'watch the wave']],
  'rect~': [['*~', '*~ 0.2', 'set the level'], ['scope~', 'scope~', 'watch the wave']],
  'tri~': [['*~', '*~ 0.2', 'set the level'], ['scope~', 'scope~', 'watch the wave']],
  'cycle~': [['*~', '*~ 0.2', 'set the level'], ['scope~', 'scope~', 'watch the wave'], ['snapshot~', 'snapshot~ 50', 'read it as numbers']],
  'phasor~': [['scope~', 'scope~', 'watch the ramp'], ['snapshot~', 'snapshot~ 50', 'read it as numbers']],
  'selector~': [['scope~', 'scope~', 'watch the wave'], ['*~', '*~ 0.2', 'set the level']],
  'adsr~': [['*~', '*~', 'shape a sound with it'], ['scope~', 'scope~', 'watch the envelope']],
  counter: [['message', 'fetch $1', 'read that step'], ['number', 'number', 'see the count']],
  multislider: [['scale', 'scale 0. 1. 48 72', 'turn steps into notes'], ['makenote', 'makenote 100 120', 'play it as a note']],
  makenote: [['pack', 'pack 0 0', 'pitch and velocity together'], ['print', 'print NOTE', 'log it']],
  midiparse: [['unpack', 'unpack 0 0', 'split pitch and velocity'], ['print', 'print MIDI', 'log it']],
  route: [['prepend', 'prepend xy', 'name it'], ['unpack', 'unpack f f', 'split the values']],
};
export function suggestNext(n, o) {
  const e = entryOf(n), out = e.outputs[o];
  if (!out) return [];
  const list = NEXT[n.ref] || (out.domain === 'signal' ? NEXT['line~'] : [['print', 'print', 'log it'], ['flonum', 'flonum', 'see the value']]);
  return list.map(([ref, syntax, why]) => ({ ref, syntax, why }));
}
