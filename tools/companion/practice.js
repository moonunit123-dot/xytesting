// ---------- Console, Practice mode: a pad for Max, DSP (gen~ codebox), C++ and HTML ----------
// It colours what you type, hints the usual next words (faded), points out small slips with a one-tap fix,
// and gives a green tick when the text looks like it should work. Nothing is ever run or compiled.
const PKEY = 'field-companion-practice';
const LANGS = {
  max: { name: 'Max', note: 'One box per line, as you would type it into an object box. // starts a comment.' },
  dsp: { name: 'DSP', note: 'gen~ codebox (GenExpr): in1, out1, Param, History. Statements end with ;' },
  cpp: { name: 'C++', note: 'Plain C++ of the kind a DSP loop uses. Statements end with ; and blocks with { }.' },
  html: { name: 'HTML', note: 'Tags open and close: <div> … </div>. Attributes take quotes: class="x".' },
};
const PSTART = {
  max: '// a pulse you can hear\nmetro 250\ncounter 0 7\nscale 0 7 200. 800.\ncycle~\n*~ 0.2\nezdac~',
  dsp: '// a quiet sine with a gain control\nParam gain(0.5);\nHistory phase(0);\nout1 = cycle(440) * gain;',
  cpp: '#include <cmath>\n\nvoid process(float* out, int n) {\n  for (int i = 0; i < n; ++i) {\n    out[i] = std::sin(phase);\n    phase += 2.0f * M_PI * freq / sr;\n  }\n}',
  html: '<!DOCTYPE html>\n<html>\n<body>\n  <h1>Mixer</h1>\n  <input type="range" min="0" max="127">\n</body>\n</html>',
};
// Hints: [what you have typed so far, the usual full line, what it means]
const DSP_FN = { cycle: 'sine oscillator, cycle(freq)', phasor: 'ramp 0 to 1, phasor(freq)', noise: 'white noise, noise()', mix: 'blend, mix(a, b, t): t 0 is a, 1 is b', clamp: 'keep inside, clamp(x, lo, hi)', clip: 'same as clamp', scale: 'map a range, scale(x, inlo, inhi, outlo, outhi)', wrap: 'wrap into a range', fold: 'fold back into a range', sin: 'sine of an angle', cos: 'cosine', tanh: 'soft saturation, tanh(x)', abs: 'make positive', floor: 'round down', ceil: 'round up', min: 'smaller of two', max: 'larger of two', pow: 'power, pow(x, y)', sqrt: 'square root', exp: 'e to the power', log: 'natural log', mtof: 'MIDI note to Hz', ftom: 'Hz to MIDI note', dbtoa: 'dB to gain', atodb: 'gain to dB', mstosamps: 'ms to samples', sampstoms: 'samples to ms', latch: 'hold a value while the gate is 0', sah: 'sample and hold', delta: 'change since last sample', change: 'sign of the change', accum: 'running total', counter: 'count up and wrap', slide: 'smooth up and down, slide(x, up, down)', selector: 'pick an input', gate: 'route to an output', elapsed: 'samples since start', samplerate: 'the sample rate', peek: 'read a buffer', poke: 'write a buffer', sample: 'read a buffer with interpolation', fract: 'the part after the point', sign: '-1, 0 or 1', smoothstep: 'S-shaped curve' };
const HINTS = {
  max: [],
  dsp: [
    ['out1', 'out1 = in1 * gain;', 'out1 is the first outlet; in1 the first inlet'],
    ['out2', 'out2 = in2 * gain;', 'second outlet'],
    ['Param', 'Param gain(0.5);', 'a value you can set from outside: [param gain 0.5( into gen~'],
    ['History', 'History prev(0);', 'remembers last sample\'s value: the basis of feedback and filters'],
    ['Delay', 'Delay echo(44100);', 'a delay line, length in samples'],
    ['Data', 'Data table(512);', 'local memory you can peek and poke'],
    ['Buffer', 'Buffer buf("mybuf");', 'reads a [buffer~ mybuf] in the patch'],
    ['out1 = cycle', 'out1 = cycle(440);', 'a 440 Hz sine'],
    ['out1 = noise', 'out1 = noise() * 0.1;', 'quiet white noise'],
    ['out1 = mix', 'out1 = mix(in1, in2, gain);', 'blend two inputs'],
    ['prev =', 'prev = mix(prev, in1, 0.01);', 'one-pole smoother: a gentle low-pass'],
    ['out1 = tanh', 'out1 = tanh(in1 * 2);', 'soft clip: louder in, rounder out'],
    ['if', 'if (in1 > 0) {', 'GenExpr has if blocks too'],
  ],
  cpp: [
    ['#include', '#include <cmath>', 'brings in sin, cos, pow and friends'],
    ['#include <v', '#include <vector>', 'growable arrays'],
    ['for', 'for (int i = 0; i < n; ++i) {', 'loop over n samples'],
    ['float', 'float gain = 0.5f;', 'the f keeps it a float (0.5 alone is a double)'],
    ['double', 'double phase = 0.0;', 'more precise: good for phase'],
    ['int', 'int n = 512;', 'a whole number'],
    ['if', 'if (x > 1.0f) {', 'run the block only when true'],
    ['} else', '} else {', 'otherwise'],
    ['while', 'while (phase >= 1.0) {', 'repeat while true'],
    ['return', 'return 0;', 'hand a value back'],
    ['void', 'void process(float* out, int n) {', 'a function that fills a buffer'],
    ['int main', 'int main() {', 'where a program starts'],
    ['class', 'class Osc {', 'bundle state and functions'],
    ['public', 'public:', 'members below are usable from outside'],
    ['std::vector', 'std::vector<float> buf(512);', '512 floats, all 0'],
    ['std::sin', 'std::sin(phase)', 'sine, phase in radians'],
    ['out[i]', 'out[i] = std::sin(phase) * gain;', 'write one sample'],
    ['phase +', 'phase += 2.0 * M_PI * freq / sr;', 'step the phase one sample'],
    ['//', '// what this does', 'a comment: ignored by the compiler'],
  ],
  html: [
    ['<!', '<!DOCTYPE html>', 'first line: says "modern HTML"'],
    ['<html', '<html lang="en-AU">', 'the whole page'],
    ['<head', '<head>', 'settings and title, not shown'],
    ['<meta', '<meta name="viewport" content="width=device-width, initial-scale=1">', 'makes phones show it at the right size'],
    ['<title', '<title>Page</title>', 'the tab title'],
    ['<link', '<link rel="stylesheet" href="style.css">', 'loads a stylesheet'],
    ['<body', '<body>', 'everything you see'],
    ['<h1', '<h1>Heading</h1>', 'the main heading'],
    ['<p', '<p>Text</p>', 'a paragraph'],
    ['<div', '<div class="panel">', 'a box to group things'],
    ['<a', '<a href="#">link</a>', 'a link'],
    ['<img', '<img src="knob.png" alt="Knob">', 'a picture; alt describes it'],
    ['<button', '<button type="button">Play</button>', 'a button'],
    ['<input', '<input type="range" min="0" max="127">', 'a slider, like a Max slider'],
    ['<label', '<label>Gain <input type="range"></label>', 'names a control'],
    ['<canvas', '<canvas id="scope" width="300" height="100"></canvas>', 'draw with script'],
    ['<script', '<script src="app.js"><\/script>', 'loads a script'],
  ],
};
// Max hints come from the Lab's own library: typing an object name offers its usual arguments.
for (const e of entries) {
  if (e.maxclass !== 'newobj' && !['toggle', 'button', 'slider', 'pictslider', 'number', 'flonum', 'live.dial', 'multislider'].includes(e.maxclass)) continue;
  const name = e.syntax.split(/\s+/)[0];
  HINTS.max.push([name, e.syntax, e.meaning]);
}
const MAX_OK = new Set([...entries.map((e) => e.id), ...entries.map((e) => e.syntax.split(/\s+/)[0]), 't', 'b', 'i', 'f', 'trigger', 'bang', 'int', 'float', 'pack', 'unpack', 'gate', 'loadbang', 'print']);
const DSP_DECL = new Set(['Param', 'History', 'Delay', 'Data', 'Buffer']);
const DSP_KEYS = new Set(['if', 'else', 'for', 'while', 'return', 'break', 'continue', ...DSP_DECL]);
const CPP_KEYS = new Set(['int', 'float', 'double', 'bool', 'char', 'void', 'auto', 'const', 'static', 'unsigned', 'long', 'if', 'else', 'for', 'while', 'do', 'return', 'break', 'continue', 'class', 'struct', 'public', 'private', 'protected', 'namespace', 'using', 'true', 'false', 'nullptr', 'new', 'delete', 'switch', 'case', 'default', 'template', 'typename', 'include', 'define']);
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', '!doctype']);

let PS = { lang: 'max', text: { ...PSTART } };
try { const s = JSON.parse(localStorage.getItem(PKEY)); if (s && LANGS[s.lang]) PS = { lang: s.lang, text: { ...PSTART, ...s.text } }; } catch {}
const saveP = () => { try { localStorage.setItem(PKEY, JSON.stringify(PS)); } catch {} };

// ---- colouring ----
const ptok = (cls, s) => (cls ? `<span class="k-${cls}">${esc(s)}</span>` : esc(s));
function colourLine(lang, line) {
  if (lang === 'html') {
    return esc(line).replace(/(&lt;!--.*?--&gt;)|(&lt;\/?)([\w!-]+)((?:[^&]|&(?!gt;))*?)(\/?&gt;)/g, (m, com, open, tag, attrs, close) => {
      if (com) return `<span class="k-com">${com}</span>`;
      const a = attrs.replace(/([\w-]+)(=)(&quot;[^&]*?&quot;|"[^"]*"|[^\s"&]+)?/g, (x, n, eq, v) => `<span class="k-attr">${n}</span>${eq}${v ? `<span class="k-str">${v}</span>` : ''}`);
      return `<span class="k-pun">${open}</span><span class="k-tag">${tag}</span>${a}<span class="k-pun">${close}</span>`;
    });
  }
  const ci = line.indexOf('//'); const code = ci >= 0 ? line.slice(0, ci) : line, com = ci >= 0 ? line.slice(ci) : '';
  let out = '';
  if (lang === 'max') {
    const m = /^(\s*)(\S+)(.*)$/.exec(code);
    if (m) {
      const known = MAX_OK.has(m[2]);
      out = esc(m[1]) + ptok(known ? (/~$/.test(m[2]) ? 'sig' : 'fn') : 'unk', m[2]) + m[3].split(/(\s+)/).map((w) => (/^-?\d*\.?\d+\.?$/.test(w) ? ptok('num', w) : /^[@]/.test(w) ? ptok('attr', w) : esc(w))).join('');
    } else out = esc(code);
  } else {
    const re = /("(?:[^"\\]|\\.)*"?)|(#\s*\w+)|(\b\d*\.?\d+(?:e-?\d+)?f?\b)|([A-Za-z_][\w:]*)|(\s+)|(.)/g; let r;
    while ((r = re.exec(code))) {
      if (r[1]) out += ptok('str', r[1]);
      else if (r[2]) out += ptok('key', r[2]);
      else if (r[3]) out += ptok('num', r[3]);
      else if (r[4]) {
        const w = r[4], next = code.slice(re.lastIndex).trimStart()[0];
        const key = lang === 'dsp' ? DSP_KEYS.has(w) : CPP_KEYS.has(w);
        const fn = next === '(' && (lang === 'cpp' || DSP_FN[w]);
        const io = lang === 'dsp' && /^(in|out)\d+$/.test(w);
        out += ptok(key ? 'key' : io ? 'sig' : fn ? 'fn' : lang === 'dsp' && next === '(' ? 'unk' : '', w);
      } else out += esc(r[5] || r[6]);
    }
  }
  return out + (com ? ptok('com', com) : '');
}

// ---- checks: each issue is { line, level: bad | maybe | note, msg, fix?: (lines) => void } ----
function checkCode(lang, text) {
  const L = text.split('\n'), out = [], add = (line, level, msg, fix) => out.push({ line, level, msg, fix });
  const near = (w, pool) => { let best = null, bd = 9; for (const p of pool) { const d = lev(w, p); if (d < bd && (d <= 1 || (d === 2 && p[0] === w[0] && w.length > 3))) { bd = d; best = p; } } return best; };
  if (lang === 'max') {
    L.forEach((raw, k) => {
      const line = raw.replace(/\/\/.*$/, '').trim(); if (!line) return;
      if (/\s{2,}/.test(line)) add(k, 'note', 'Extra spaces between words. Max keeps one.', (l) => { l[k] = l[k].replace(/(\S)\s{2,}/g, '$1 '); });
      const w = line.split(/\s+/), name = w[0];
      const glued = /^([a-z][\w.]*?~?)(-?\d[\d.]*)$/.exec(name);
      if (glued && MAX_OK.has(glued[1])) return add(k, 'bad', `"${name}" needs a space: the object is ${glued[1]}, the argument ${glued[2]}.`, (l) => { l[k] = l[k].replace(name, `${glued[1]} ${glued[2]}`); });
      if (!MAX_OK.has(name)) {
        const tilde = MAX_OK.has(name + '~') ? name + '~' : null, guess = tilde || near(name, MAX_OK);
        return add(k, 'maybe', guess ? `"${name}" isn't in Field's library. Did you mean ${guess}?${tilde ? ' The ~ makes it the audio-rate version.' : ''}` : `"${name}" isn't in Field's library. It may still be a real Max object: check its help file.`, guess ? (l) => { l[k] = l[k].replace(name, guess); } : null);
      }
      if ((name === 'scale' || name === 'zmap') && w.length >= 5) {
        const o = w.slice(3, 5);
        if (o.every((x) => /^-?\d+$/.test(x)) && Math.abs(+o[1] - +o[0]) <= 4) add(k, 'maybe', `${name} gives whole numbers when its output range has no decimal point, so ${o[0]} to ${o[1]} only has ${Math.abs(o[1] - o[0]) + 1} steps. Write ${o[0]}. ${o[1]}. for smooth values.`, (l) => { l[k] = l[k].replace(/^(\s*\S+\s+\S+\s+\S+\s+)(-?\d+)(\s+)(-?\d+)/, '$1$2.$3$4.'); });
      }
      if (name === 'metro' && w[1] !== undefined && +w[1] < 5) add(k, 'maybe', `metro ${w[1]} fires every ${w[1]} ms: very fast for messages. 10 or more is usual.`);
      if (/~$/.test(name) && k > 0) {
        const prev = L.slice(0, k).reverse().map((x) => x.replace(/\/\/.*$/, '').trim()).find(Boolean);
        if (prev && /^(metro|counter|toggle|button)$/.test(prev.split(/\s+/)[0]) && !['line~', 'sig~', 'cycle~', 'phasor~', 'saw~', 'rect~', 'tri~'].includes(name)) add(k, 'note', `${prev.split(/\s+/)[0]} sends messages, ${name} works on audio. Messages into a ~ object usually set an argument.`);
      }
    });
  } else if (lang === 'dsp' || lang === 'cpp') {
    let depth = 0, paren = 0, needMath = false; const opens = [];
    L.forEach((raw, k) => {
      const code = raw.replace(/\/\/.*$/, '').replace(/"(?:[^"\\]|\\.)*"/g, '""'), t = code.trim(); if (!t) return;
      for (const ch of code) { if (ch === '{') { depth++; opens.push(k); } if (ch === '}') { depth--; opens.pop(); if (depth < 0) { add(k, 'bad', 'A } with no { to close.', (l) => { l[k] = l[k].replace('}', ''); }); depth = 0; } } if (ch === '(') paren++; if (ch === ')') paren--; }
      if (paren !== 0) { add(k, 'bad', paren > 0 ? `${paren} ( not closed on this line.` : `${-paren} ) too many on this line.`, paren > 0 ? (l) => { l[k] = l[k].replace(/;?\s*$/, ')'.repeat(paren) + (/;\s*$/.test(l[k]) ? ';' : '')); } : null); paren = 0; }
      const endsOk = /[{};:,(]$/.test(t) || /^#/.test(t) || /^(else|do)$/.test(t) || /[=+\-*/<>&|]$/.test(t) || /^}\s*else\b.*\{?$/.test(t)
        || /^(if|for|while|else if|switch)\b.*\)$/.test(t) || /^(public|private|protected):?$/.test(t);
      if (!endsOk) add(k, 'bad', 'Missing ; at the end of this line.', (l) => { l[k] = l[k].replace(/\s*$/, ';'); });
      const sp = /\b(if|for|while|switch)\(/.exec(code);
      if (sp) add(k, 'note', `Most people write "${sp[1]} (" with a space. It works either way.`, (l) => { l[k] = l[k].replace(`${sp[1]}(`, `${sp[1]} (`); });
      if (/[\w\])]=(?!=)[\w(-]/.test(code)) add(k, 'note', 'Spaces around = make it easier to read.', (l) => { l[k] = l[k].replace(/([\w\])])=(?!=)([\w(-])/g, '$1 = $2'); });
      if (lang === 'dsp') {
        const low = /^(param|history|delay|data|buffer)\b/.exec(t);
        if (low) add(k, 'bad', `GenExpr declarations start with a capital: ${low[1][0].toUpperCase() + low[1].slice(1)}.`, (l) => { l[k] = l[k].replace(low[1], low[1][0].toUpperCase() + low[1].slice(1)); });
        const declared = new Set(L.flatMap((x) => [...x.matchAll(/\b(?:Param|History|Delay|Data|Buffer)\s+(\w+)/gi)].map((m) => m[1])));
        for (const m of code.matchAll(/\b([a-z_]\w*)\s*\(/g)) {
          if (declared.has(m[1])) continue;
          if (DSP_FN[m[1]] || ['if', 'for', 'while'].includes(m[1]) || L.some((x) => new RegExp(`\\b${m[1]}\\s*\\([^)]*\\)\\s*\\{`).test(x))) continue;
          const g = near(m[1], Object.keys(DSP_FN));
          add(k, 'maybe', `${m[1]}() isn't a GenExpr operator I know.${g ? ` Did you mean ${g}?` : ''}`, g ? (l) => { l[k] = l[k].replace(new RegExp(`\\b${m[1]}\\s*\\(`), g + '('); } : null);
        }
        if (/\bout\d\b/.test(code) && !/=/.test(code)) add(k, 'maybe', 'An out needs a value: out1 = something;');
      } else {
        const inc = /^#\s*include\s+([\w.]+)\s*$/.exec(t);
        if (inc) add(k, 'bad', `#include needs <${inc[1]}> or "${inc[1]}".`, (l) => { l[k] = l[k].replace(inc[1], `<${inc[1]}>`); });
        const fl = /\bfloat\s+\w+\s*=\s*(-?\d+\.\d+)(?!f)\b/.exec(code);
        if (fl) add(k, 'note', `${fl[1]} on its own is a double. ${fl[1]}f keeps it a float.`, (l) => { l[k] = l[k].replace(new RegExp(`${fl[1].replace('.', '\\.')}(?!f)`), fl[1] + 'f'); });
        const mf = /\b(sin|cos|pow|sqrt|tanh)\s*\(/.exec(code);
        if (!needMath && mf && !L.some((x) => /#\s*include\s*<c?math(\.h)?>/.test(x))) { needMath = true; add(0, 'maybe', `${mf[1]} on line ${k + 1} needs #include <cmath> at the top.`, (l) => { if (!l.some((x) => /<cmath>/.test(x))) l.unshift('#include <cmath>'); }); }
      }
    });
    if (depth > 0) add(opens[opens.length - 1], 'bad', `${depth} { not closed by the end.`, (l) => { for (let i = 0; i < depth; i++) l.push('}'); });
  } else {
    const stack = [];
    L.forEach((raw, k) => {
      for (const m of raw.replace(/<!--.*?-->/g, '').matchAll(/<(\/?)([\w!-]+)([^>]*?)(\/?)(>|$)/g)) {
        const [, close, tagRaw, attrs, self, end] = m, tag = tagRaw.toLowerCase();
        if (!end) { add(k, 'bad', `<${tagRaw} is missing its >.`, (l) => { l[k] = l[k].replace(/\s*$/, '>'); }); continue; }
        for (const a of attrs.matchAll(/([\w-]+)=([^\s"'>]+)/g)) add(k, 'maybe', `Put the value in quotes: ${a[1]}="${a[2]}".`, (l) => { l[k] = l[k].replace(a[0], `${a[1]}="${a[2]}"`); });
        if (tag === 'img' && !/\balt=/.test(attrs)) add(k, 'maybe', 'An <img> needs alt="…" to describe it.', (l) => { l[k] = l[k].replace(/<img/i, '<img alt=""'); });
        if (close) {
          const at = stack.map((s) => s.tag).lastIndexOf(tag);
          if (at < 0) add(k, 'maybe', `</${tag}> closes nothing.`, (l) => { l[k] = l[k].replace(`</${tagRaw}>`, ''); });
          else { for (const s of stack.splice(at).slice(1)) add(s.line, 'bad', `<${s.tag}> is never closed (</${tag}> came first).`, (l) => { l[s.line] = l[s.line].replace(/\s*$/, `</${s.tag}>`); }); }
        } else if (!self && !VOID_TAGS.has(tag)) stack.push({ tag, line: k });
      }
    });
    for (const s of stack) add(s.line, 'bad', `<${s.tag}> is never closed.`, (l) => { l.push(`</${s.tag}>`); });
  }
  return out.sort((a, b) => ({ bad: 0, maybe: 1, note: 2 }[a.level] - { bad: 0, maybe: 1, note: 2 }[b.level] || a.line - b.line));
}
function lev(a, b) { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }

// ---- hints for the line the caret is on ----
function pCaretLine() { const ta = $('pEd'), v = ta.value, at = ta.selectionStart; const s = v.lastIndexOf('\n', at - 1) + 1, e = v.indexOf('\n', at); return { s, e: e < 0 ? v.length : e, k: v.slice(0, s).split('\n').length - 1, atEnd: at === (e < 0 ? v.length : e) }; }
function hintsFor(lang, line) {
  const t = line.trimStart(), ind = line.slice(0, line.length - t.length);
  if (!t) return [];
  if (lang === 'html') {
    const open = /<([\w-]+)[^>]*>([^<]*)$/.exec(t);
    if (open && !VOID_TAGS.has(open[1].toLowerCase()) && !t.includes(`</${open[1]}>`)) return [{ full: ind + t + `</${open[1]}>`, why: `close the <${open[1]}>` }];
  }
  const pool = HINTS[lang].filter(([, full]) => full.startsWith(t) && full !== t);
  const exact = pool.filter(([p]) => t.startsWith(p) || p.startsWith(t));
  return exact.slice(0, 4).map(([, full, why]) => ({ full: ind + full, why }));
}
function meaningOf(lang, line) {
  const t = line.replace(/\/\/.*$/, '').trim(); if (!t) return '';
  if (lang === 'max') { const e = lib[refFromText(t)] || lib[t.split(/\s+/)[0]]; return e ? `${e.syntax.split(/\s+/)[0]}: ${e.meaning}` : ''; }
  if (lang === 'dsp') { const f = [...t.matchAll(/\b([a-z]\w*)\s*\(/g)].map((m) => m[1]).find((x) => DSP_FN[x]); if (f) return `${f}: ${DSP_FN[f]}`; }
  const h = HINTS[lang].filter(([p]) => t.startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0];
  return h ? h[2] : '';
}

// ---- drawing ----
let pIssues = [];
function practiceAll() {
  document.querySelectorAll('#pLangs [data-l]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === PS.lang));
  $('practice').dataset.lang = PS.lang; $('pNote').textContent = LANGS[PS.lang].note;
  const ta = $('pEd'); if (ta.value !== PS.text[PS.lang]) ta.value = PS.text[PS.lang];
  $('pStarters').innerHTML = HINTS[PS.lang].filter((h, k, a) => PS.lang !== 'max' || ['metro', 'counter', 'scale', 'line~', 'cycle~', '*~', 'pack', 'route', 'ezdac~', 'snapshot~', 'pictslider', 'zmap'].includes(h[0]))
    .slice(0, 14).map(([, full, why]) => `<button data-ins="${esc(full)}" title="${esc(why)}"><code>${esc(full.length > 28 ? full.slice(0, 27) + '…' : full)}</code></button>`).join('');
  pDraw();
}
function pDraw() {
  const ta = $('pEd'), lang = PS.lang, lines = ta.value.split('\n'), c = document.activeElement === ta ? pCaretLine() : null;
  const hs = c ? hintsFor(lang, lines[c.k]) : [];
  $('pHl').innerHTML = lines.map((l, k) => colourLine(lang, l) + (c && c.k === k && c.atEnd && hs[0] ? `<span class="k-ghost">${esc(hs[0].full.slice(l.length))}</span>` : '')).join('\n') + '\n';
  $('pHl').scrollTop = ta.scrollTop; $('pHl').scrollLeft = ta.scrollLeft;
  const mean = c ? meaningOf(lang, lines[c.k]) : '';
  $('pHint').innerHTML = (hs.length ? hs.map((h, i) => `<button data-acc="${i}"><span>↹</span><code>${esc(h.full.trim())}</code></button>`).join('') : '') + (mean ? `<p>${esc(mean)}</p>` : hs.length ? '' : '<p class="muted">Type, and the usual next words show faded. Tab or tap a hint to take it.</p>');
  $('pHint').hints = hs;
  pIssues = checkCode(lang, ta.value);
  const bad = pIssues.filter((x) => x.level === 'bad').length, maybe = pIssues.filter((x) => x.level === 'maybe').length;
  $('pVerdict').className = 'pverdict ' + (bad ? 'bad' : maybe ? 'maybe' : 'good');
  $('pVerdict').innerHTML = bad ? `<b>✕</b> ${bad} thing${bad > 1 ? 's' : ''} would stop this working` : maybe ? `<b>!</b> Probably works; ${maybe} thing${maybe > 1 ? 's' : ''} to look at` : `<b>✓</b> Should work. <span class="muted">Not tested: nothing here runs it.</span>`;
  $('pIssues').innerHTML = pIssues.map((x, i) => `<div class="issue ${x.level === 'note' ? 'note' : x.level}"><button class="cline" data-go="${x.line}">line ${x.line + 1}</button><span>${esc(x.msg)}</span>${x.fix ? `<button data-fix="${i}">Fix</button>` : ''}</div>`).join('');
  $('pFixAll').hidden = pIssues.filter((x) => x.fix).length < 2;
}
function pSet(text, caret) { const ta = $('pEd'); ta.value = text; PS.text[PS.lang] = text; saveP(); if (caret !== undefined) { ta.focus(); ta.setSelectionRange(caret, caret); } pDraw(); }
function pAccept(i = 0) {
  const h = ($('pHint').hints || [])[i]; if (!h) return false;
  const ta = $('pEd'), c = pCaretLine(), v = ta.value; pSet(v.slice(0, c.s) + h.full + v.slice(c.e), c.s + h.full.length); return true;
}
function pFix(list) {
  const l = $('pEd').value.split('\n'); for (const x of list.slice().sort((a, b) => b.line - a.line)) x.fix(l); pSet(l.join('\n'));
}
function initPractice() {
  $('pLangs').innerHTML = Object.entries(LANGS).map(([k, v]) => `<button data-l="${k}" aria-pressed="false">${v.name}</button>`).join('');
  $('pLangs').onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b) return; PS.lang = b.dataset.l; saveP(); practiceAll(); };
  const ta = $('pEd');
  ta.oninput = () => { PS.text[PS.lang] = ta.value; saveP(); pDraw(); };
  for (const ev of ['keyup', 'click', 'focus', 'blur']) ta.addEventListener(ev, () => pDraw());
  ta.onscroll = () => { $('pHl').scrollTop = ta.scrollTop; $('pHl').scrollLeft = ta.scrollLeft; };
  ta.onkeydown = (e) => {
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); if (!pAccept()) { const s = ta.selectionStart; pSet(ta.value.slice(0, s) + '  ' + ta.value.slice(ta.selectionEnd), s + 2); } }
    if (e.key === 'Enter') { const c = pCaretLine(), ind = /^\s*/.exec(ta.value.slice(c.s, c.e))[0] + (/\{\s*$/.test(ta.value.slice(c.s, ta.selectionStart)) ? '  ' : ''); if (ind) { e.preventDefault(); const s = ta.selectionStart; pSet(ta.value.slice(0, s) + '\n' + ind + ta.value.slice(ta.selectionEnd), s + 1 + ind.length); } }
  };
  $('pHint').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-acc]'); if (b) { e.preventDefault(); pAccept(+b.dataset.acc); } });
  $('pStarters').onclick = (e) => {
    const b = e.target.closest('[data-ins]'); if (!b) return;
    const v = ta.value, at = document.activeElement === ta ? ta.selectionEnd : v.length, eol = v.indexOf('\n', at), p = eol < 0 ? v.length : eol;
    const ins = (v && !v.endsWith('\n') || p < v.length ? '\n' : '') + b.dataset.ins; pSet(v.slice(0, p) + ins + v.slice(p), p + ins.length);
  };
  $('pIssues').onclick = (e) => {
    const f = e.target.closest('[data-fix]'), g = e.target.closest('[data-go]');
    if (f) pFix([pIssues[+f.dataset.fix]]);
    if (g) { const k = +g.dataset.go, at = ta.value.split('\n').slice(0, k + 1).join('\n').length; ta.focus(); ta.setSelectionRange(at, at); pDraw(); }
  };
  $('pFixAll').onclick = () => pFix(pIssues.filter((x) => x.fix));
  $('pReset').onclick = () => pSet(PSTART[PS.lang]);
  $('pClear').onclick = () => pSet('', 0);
  $('pCopy').onclick = () => navigator.clipboard?.writeText(ta.value).then(() => { $('pVerdict').insertAdjacentHTML('beforeend', ' <span class="muted">Copied.</span>'); }, () => {});
}
initPractice();
