// ---------- Console: snippets of this patch as colour-coded script, or as faded text to type out ----------
// Modelled on the Dev Index console: its own colour key, small phrases you can save, and a typing guide for
// spacing, symbols and grammar on the line you are on. Nothing here runs: it is for reading and writing practice.
const CKEY = 'field-companion-console-v1';
let C = { src: 'boxes', mode: 'trace', phrases: null, drafts: {} };
try { Object.assign(C, JSON.parse(localStorage.getItem(CKEY)) || {}); } catch {}
if (!Array.isArray(C.phrases)) C.phrases = ['[pack 0. 50]', '[line~ 0.]', '[scale 0 127 0. 1.]', '[t b f]', '[expr pow($f1, 2.)]', 'outlet(0, v);', 'function bang() {\n  outlet(0, stored);\n}'];
if (!C.drafts || typeof C.drafts !== 'object') C.drafts = {};
const saveC = () => { try { localStorage.setItem(CKEY, JSON.stringify(C)); } catch {} };
const hashS = (s) => { let h = 0; for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) | 0; return (h >>> 0).toString(36); };
const boxText = (n) => `[${n.syntax || entryOf(n).maxclass}]`;
const kindOf = (t) => (/^\s*\[/.test(t) || (refFromText(t) && !/[;(){}=]/.test(t)) ? 'max' : 'js');
const cMsg = (s) => { $('cMsg').textContent = s; };
let cList = [], cCur = null, delArm = -1;
const cKind = () => (cCur.id === 'new' ? kindOf($('cEd').value) : cCur.kind);
const dKey = () => C.mode + ':' + hashS(cCur.id === 'new' ? 'new' : cCur.text);

// Snippets come from the patch you are building: every box, the wires, the whole patch as v8, or one box at a time.
function cSources() {
  const L = [], N = state.nodes.filter((n) => n.on !== false && n.ref !== 'idea' && cls(n) !== 'comment');
  if (N.length) {
    L.push({ id: 'boxes', group: 'This patch', label: 'Every box', kind: 'max', text: N.map(boxText).join('\n') });
    const wires = state.edges.filter((e) => e.on !== false).map((e) => {
      const A = node(e.a), B = node(e.b);
      if (!A || !B || !N.includes(A) || !N.includes(B)) return null;
      return `${boxText(A)}${e.o ? ' out ' + (e.o + 1) : ''} -> ${boxText(B)}${e.i ? ' in ' + (e.i + 1) : ''}`;
    }).filter(Boolean);
    if (wires.length) L.push({ id: 'wires', group: 'This patch', label: 'Wires, box to box', kind: 'max', text: wires.join('\n') });
    L.push({ id: 'v8', group: 'This patch', label: 'Whole patch as a v8 script', kind: 'js', text: toV8Builder(state) });
    for (const n of N) L.push({ id: 'max:' + n.id, group: 'One box: Max text', label: `${n.name} · ${boxText(n)}`, kind: 'max', text: boxText(n) });
    for (const n of N) L.push({ id: 'js:' + n.id, group: 'One box: v8 version', label: `${n.name} · ${n.syntax.split(/\s+/)[0] || n.ref}`, kind: 'js', text: entryOf(n).js });
  }
  C.phrases.forEach((p, k) => L.push({ id: 'ph:' + k, group: 'My phrases', label: p.split('\n')[0].slice(0, 40) + (p.includes('\n') ? ' …' : ''), kind: kindOf(p), text: p }));
  L.push({ id: 'new', group: 'My phrases', label: 'Blank: write a new phrase', kind: 'js', text: '' });
  return L;
}

// Colour coding. kw: object name or keyword, nu: number, st: text in quotes, ar: placeholder ($f1), sym: symbol, cm: comment.
const TOK = /\/\/[^\n]*|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\$[fis]?\d+|\[[^\s\[\]]+|\b(?:const|let|var|function|return|if|else|for|new|this|true|false|null|inlets|outlets|outlet|post|messagename|arguments)\b|-?\b\d+\.?\d*|\.\d+|[\[\]{}()<>=+*\/|:;,~.$-]/g;
function cTokens(src) {
  const r = [];
  for (const m of src.matchAll(TOK)) {
    const t = m[0], s = m.index;
    if (t[0] === '[' && t.length > 1) { r.push([s, s + 1, 'sym'], [s + 1, s + t.length, /^-?\.?\d/.test(t.slice(1)) ? 'nu' : 'kw']); continue; }
    r.push([s, s + t.length, t.startsWith('//') ? 'cm' : /^["']/.test(t) ? 'st' : /^\$./.test(t) ? 'ar' : /^-?\.?\d/.test(t) ? 'nu' : /^\w/.test(t) ? 'kw' : 'sym']);
  }
  return r;
}
function classMap(src) { const c = new Array(src.length).fill(''); for (const [s, e, k] of cTokens(src)) for (let j = s; j < e; j++) c[j] = 'k-' + k; return c; }
function paintCells(cells) {
  let h = '', cur = null, buf = '';
  const flush = () => { if (buf) h += cur ? `<span class="${cur}">${esc(buf)}</span>` : esc(buf); buf = ''; };
  for (const [ch, c] of cells) { if (c !== cur) { flush(); cur = c; } buf += ch; }
  flush(); return h;
}
// Trace layer: what you typed, coloured when it matches and red when it does not, then the rest of the example faded.
// It sits exactly under the transparent text box, one character for one, so spaces show as faded dots only in the faded part.
function traceHTML(typed, target) {
  const cl = classMap(target), T = typed.split('\n'), G = target.split('\n'), cur = T.length - 1, off = [], cells = [];
  G.reduce((o, g) => (off.push(o), o + g.length + 1), 0);
  const ghost = (i, from) => { for (let k = from; k < G[i].length; k++) cells.push([G[i][k] === ' ' ? '·' : G[i][k], 'gh ' + cl[off[i] + k]]); };
  T.forEach((tl, i) => {
    const gl = G[i] ?? '';
    for (let k = 0; k < tl.length; k++) cells.push([tl[k], k < gl.length && tl[k] === gl[k] ? cl[off[i] + k] : 'bad']);
    if (i === cur && i < G.length) ghost(i, tl.length);
    if (i < cur) cells.push(['\n', '']);
  });
  for (let i = T.length; i < G.length; i++) { cells.push(['\n', '']); ghost(i, 0); }
  return paintCells(cells) + '\n ';
}

// ---------- typing guide: spacing, symbols and grammar ----------
const nameCh = (c) => (c === ' ' ? 'a space' : c === '\n' || c === undefined ? 'a new line' : `“${c}”`);
function expectWhy(want, prev, kind, gl, k) {
  if (want === ' ') return /^\s*$/.test(gl.slice(0, k)) ? 'Indent: two spaces for each level inside braces (⇥ types them).' : kind === 'max' ? 'Max separates an object name and each argument with one space.' : 'A space between words, and after a comma, keeps it readable.';
  if (want === '.') return /\d/.test(prev) ? 'A dot after a number makes it a float in Max: 0. is a decimal, 0 a whole number.' : 'A dot reaches inside something: console.log, box.rect, Math.pow.';
  if (want === '~') return 'The tilde is part of the name: ~ objects work on audio (line~ is audio, line is numbers).';
  if (want === ';') return 'A semicolon ends a JavaScript statement.';
  if (want === '[' || want === ']') return kind === 'max' ? 'Brackets draw a box in these notes; in Max you type only what is inside.' : 'Square brackets make a list (an array) or pick one item from it.';
  if (want === '(' || want === ')') return 'Round brackets hold what a function is given, or group maths.';
  if (want === '{' || want === '}') return 'Braces wrap a block: the body of a function or an if.';
  if (want === '$') return '$f1 is whatever arrives at the first inlet, as a float ($i1 as a whole number, $1 in a message box).';
  if (want === ',') return kind === 'max' && !/\(/.test(gl) ? 'In a Max message a comma splits it into two messages, sent one after the other.' : 'A comma separates the things a function is given. A space follows it.';
  if (want === '"' || want === "'") return 'Quotes mark text, so it is read as words and not as a name.';
  if (want === '=') return gl[k + 1] === '=' || prev === '=' ? '== and === compare two values.' : 'One = stores a value in a name.';
  if (want === '-' && gl[k + 1] === '>') return '-> is how these notes draw a wire from one box to the next.';
  if ('*+/'.includes(want)) return kind === 'max' ? `${want} is maths on numbers here (${want}~ is the audio version).` : `${want} is maths.`;
  if (/[A-Z]/.test(want)) return 'Capital letter: names are case-sensitive.';
  return '';
}
const TILDE = 'cycle|saw|rect|tri|phasor|noise|lores|plugin|plugout|ezdac|dac|adsr|snapshot|sig|selector|scope';
function fieldRule(kind, line) {
  let m; const mk = (from, to, why) => ({ from, to, why });
  if (kind === 'max') {
    const open = (line.match(/\[/g) || []).length - (line.match(/\]/g) || []).length;
    if ((m = line.match(/\b(pack|pak|unpack|scale|zmap|clip|metro|random|counter|makenote|sel|select|route|prepend|print|expr|int|float|gate)(?=[\d.$\/-])/))) return mk(m[0], m[0] + ' ', 'Separate the object name from its first argument with a space.');
    if ((m = line.match(/([*+]~?|line~|cycle~|lores~|sig~|snapshot~)(?=\d)/))) return mk(m[0], m[0] + ' ', 'Separate the object name and its number with a space.');
    if ((m = line.match(new RegExp(`(^|\\[)(${TILDE})(?=[\\s\\]]|$)`)))) return mk(m[0], m[0] + '~', `${m[2]}~ is the audio object: the tilde is part of its name.`);
    if ((m = line.match(/\bpack\s+0(?=[\s\]])/))) return mk(m[0], m[0] + '.', 'pack 0 holds a whole number; 0. holds a float. Both are valid: add the dot if the value has decimals.');
    if ((m = line.match(/\[\s+/))) return mk(m[0], '[', 'No space after the opening bracket: the object name comes first.');
    if ((m = line.match(/(\S)  +/))) return mk(m[0], m[1] + ' ', 'One space between words is enough in a Max box.');
    if (open > 0 && /\S$/.test(line)) return mk(line, line.trimEnd() + ']', 'Close the box with ].');
  } else {
    const open = (line.match(/\(/g) || []).length - (line.match(/\)/g) || []).length;
    if ((m = line.match(/\bconsolelog\b/))) return mk(m[0], 'console.log', 'A dot separates the console object from its log method.');
    if ((m = line.match(/\bconsole\s+log\b/))) return mk(m[0], 'console.log', 'Use a dot, not a space, to reach a method.');
    if ((m = line.match(/\b(const|let|var)(?=[A-Za-z_$][\w$]*\s*=)/))) return mk(m[0], m[0] + ' ', 'Separate the declaration word from the name.');
    if ((m = line.match(/\b(outlet|post)\s+\(/))) return mk(m[0], m[1] + '(', 'Usually written with no space between a function name and its bracket.');
    if (/^\s*function\s+\w+\s*\([^)]*\)\s*$/.test(line)) return mk(line, line.trimEnd() + ' {', 'A function needs an opening brace for its body; close it with } on its own line.');
    if (open > 0 && /^\s*(outlet|post)\s*\(/.test(line) && !/[,(]\s*$/.test(line)) return mk(line, line.trimEnd() + ')'.repeat(open) + ';', 'Close each bracket you opened, then end with a semicolon.');
    if (open <= 0 && line.trim() && !line.includes('//') && /^\s*(outlet|post|const|let|var|return|[\w.]+\s*=(?!=))/.test(line) && !/[;{},(\[]\s*$/.test(line)) return mk(line, line.trimEnd() + ';', 'End the statement with a semicolon.');
  }
  return null;
}
const JSN = [[/\boutlet\s*\(/, 'outlet(n, value) sends out of outlet n, counting from 0 on the left.'], [/\bpost\s*\(/, 'post() writes to the Max console; add "\\n" to end the line.'],
  [/\bnewdefault\b/, 'p.newdefault(x, y, "name", args) makes a box at x, y.'], [/\bconnect\b/, 'p.connect(from, outlet, to, inlet) draws a wire; ports count from 0.'],
  [/\bfunction\s+\w+/, 'function name() { } runs when a message of that name arrives: bang, msg_float, list.'], [/\b(inlets|outlets)\s*=/, 'Sets how many inlets or outlets the v8 box shows.'],
  [/\bMath\./, 'Math holds the maths: Math.round, Math.pow, Math.random.'], [/\b(const|let)\b/, 'const names a value that will not be reassigned; let names one that will.']];
function objNote(line, kind) {
  if (kind !== 'max') return (JSN.find(([re]) => re.test(line)) || [])[1] || '';
  const names = [...line.matchAll(/\[([^\s\]]+)/g)].map((m) => m[1]);
  if (!names.length && line.trim()) names.push(line.trim().split(/\s+/)[0]);
  return [...new Set(names)].slice(0, 2).map((w) => {
    if (/^[\d.$-]/.test(w)) return 'A box starting with a number or $ is a message box: it sends what it holds.';
    const id = lib[w] ? w : refFromText(w), e = id && lib[id];
    return e ? `${w}: ${e.name}. ${e.args}` : `${w}: not an object in the Field library (fine if this is a message box).`;
  }).join(' · ');
}
function caretLine(ed) {
  const v = ed.value, pos = ed.selectionStart ?? v.length, s = v.lastIndexOf('\n', Math.max(-1, pos - 1)) + 1, e0 = v.indexOf('\n', pos), e = e0 < 0 ? v.length : e0;
  return { s, e, pos, line: v.slice(s, e), idx: (v.slice(0, s).match(/\n/g) || []).length };
}
function cAssist() {
  const ed = $('cEd'), kind = cKind(), lang = kind === 'max' ? 'Max' : 'v8 JavaScript', { s, e, pos, line, idx } = caretLine(ed);
  let html;
  if (C.mode === 'trace') {
    const t = cCur.text, v = ed.value, G = t.split('\n'), gl = G[idx] ?? '';
    let k = 0, ok = 0, bad = 0; while (k < line.length && k < gl.length && line[k] === gl[k]) k++;
    v.split('\n').forEach((tl, i) => { const g = G[i] ?? ''; for (let j = 0; j < tl.length; j++) if (j < g.length && tl[j] === g[j]) ok++; else bad++; });
    const total = t.replace(/\n/g, '').length, done = v.replace(/\s+$/, '') === t.replace(/\s+$/, '');
    let why;
    if (done) why = '✓ All of it, every character right. Press Again to go once more, or switch to Script and write it from memory.';
    else if (idx >= G.length) why = 'The example ends on the line above: delete this extra line.';
    else if (k < line.length) {
      const got = line[k], want = gl[k];
      why = want === undefined ? 'This line is longer than the example: delete the extra.' : /[“”‘’]/.test(got) ? 'Your keyboard made a curly quote. Use the straight " key in the row under the box.'
        : `You typed ${nameCh(got)}; the example has ${nameCh(want)}. ` + expectWhy(want, gl[k - 1] || '', kind, gl, k);
    } else if (k < gl.length) why = `Next is ${nameCh(gl[k])}. ` + expectWhy(gl[k], gl[k - 1] || '', kind, gl, k);
    else why = idx < G.length - 1 ? 'Line done. Press return for the next one.' : 'Last line done. Fix any red characters above.';
    const note = objNote(gl, kind);
    html = `<div class="ht">Typing guide · ${esc(lang)}</div><p class="cprog">Line ${Math.min(idx + 1, G.length)} of ${G.length} · ${ok} of ${total} right${bad ? ` · ${bad} to fix` : ''}</p><p>${esc(why)}</p>${note ? `<p class="muted">${esc(note)}</p>` : ''}`
      + `<pre class="ghost">${esc(gl || ' ')}</pre><div class="row">${done ? '<button id="cAgain">Again</button>' : idx < G.length ? '<button id="cFill">Fill this line</button>' : ''}</div><p class="muted cfoot">Optional hints, not a full syntax checker.</p>`;
    $('cAssist').innerHTML = html;
    const fill = $('cFill'), again = $('cAgain');
    if (fill) fill.onclick = () => { ed.setRangeText(gl, s, e, 'end'); cInput(); };
    if (again) again.onclick = () => { ed.value = ''; cInput(); };
    return;
  }
  const base = kind === 'max' ? ['Spaces separate an object name and its arguments. 0. is a float, 0 a whole number. Names ending in ~ are audio. Brackets draw the box.', '[pack 0. 50]']
    : ['A dot reaches a property or method, round brackets call a function, a semicolon ends a statement. Indent two spaces inside braces.', 'outlet(0, v);'];
  const fix = fieldRule(kind, line), tmpl = line.trim() && cCur.text.split('\n').find((l) => l.trim().startsWith(line.trim()) && l.trim() !== line.trim());
  const sugg = fix ? line.replace(fix.from, fix.to) : tmpl || null, note = objNote(line, kind);
  html = `<div class="ht">Typing guide · ${esc(lang)}</div><p>${esc(fix ? fix.why : base[0])}</p>${note ? `<p class="muted">${esc(note)}</p>` : ''}`
    + `<pre class="ghost">${esc(sugg ?? base[1])}</pre><div class="row"><button id="cApply">${sugg !== null ? 'Apply suggestion ↵' : 'Insert example'}</button></div><p class="muted cfoot">Optional hints, not a full syntax checker.</p>`;
  $('cAssist').innerHTML = html;
  $('cApply').onclick = () => { if (sugg !== null) ed.setRangeText(sugg, s, e, 'end'); else ed.setRangeText(base[1], pos, pos, 'end'); cInput(); };
}

// ---------- console view ----------
function cPaint() {
  const ed = $('cEd'), v = ed.value, trace = C.mode === 'trace';
  if (trace) $('cLayer').innerHTML = traceHTML(v, cCur.text);
  else { const cm = classMap(v); $('cLayer').innerHTML = paintCells(v.split('').map((ch, k) => [ch, cm[k]])) + '\n '; }
  $('cSave').hidden = trace; $('cAdd').hidden = trace || cKind() !== 'max' || cCur.id === 'wires';
  ed.closest('.ced').classList.toggle('done', trace && !!v && v.replace(/\s+$/, '') === cCur.text.replace(/\s+$/, ''));
  cAssist();
}
function cInput() {
  const ed = $('cEd'), k = dKey(), v = ed.value;
  delete C.drafts[k];
  if (C.mode === 'trace' ? v : v !== cCur.text) C.drafts[k] = v;
  const ks = Object.keys(C.drafts); while (ks.length > 30) delete C.drafts[ks.shift()];
  saveC(); cPaint();
}
function renderPhrases() {
  $('cPhrases').innerHTML = C.phrases.map((p, k) => `<span><button data-ph="${k}" aria-pressed="${C.src === 'ph:' + k}">${esc(p.split('\n')[0].slice(0, 26))}${p.includes('\n') ? ' …' : ''}</button><button class="x" data-del="${k}" aria-label="Delete this phrase">${delArm === k ? 'Delete?' : '×'}</button></span>`).join('')
    + `<span><button data-ph="new" aria-pressed="${C.src === 'new'}">+ New phrase</button></span>`;
}
function consoleAll() {
  const pr = C.mode === 'practice';
  $('cMain').hidden = pr; $('practice').hidden = !pr;
  $('cMode').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === C.mode)));
  if (pr) return practiceAll();
  cList = cSources();
  cCur = cList.find((x) => x.id === C.src) || cList[0]; C.src = cCur.id;
  if (cCur.id === 'new') C.mode = 'script';
  const groups = [...new Set(cList.map((x) => x.group))];
  $('cSrc').innerHTML = groups.map((g) => `<optgroup label="${esc(g)}">${cList.filter((x) => x.group === g).map((x) => `<option value="${esc(x.id)}"${x.id === C.src ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</optgroup>`).join('');
  $('cMode').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === C.mode)));
  const ed = $('cEd'); ed.value = C.drafts[dKey()] ?? (C.mode === 'script' ? cCur.text : '');
  ed.placeholder = cCur.id === 'new' ? 'Write a phrase: [pack 0. 50] or outlet(0, v);' : '';
  $('cNote').textContent = C.mode === 'trace' ? 'Type over the faded text. Right characters take their colour, wrong ones turn red, and faded dots are spaces.' : 'Edit freely: the colours follow as you type, and the guide checks the line you are on.';
  delArm = -1; cMsg(''); renderPhrases(); cPaint();
}
function initConsole() {
  const ed = $('cEd'), coarse = matchMedia('(pointer: coarse)');
  $('cSrc').onchange = (e) => { C.src = e.target.value; saveC(); consoleAll(); };
  $('cMode').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; if (b.dataset.m === 'trace' && C.src === 'new') return cMsg('Save it as a phrase first, then trace it.'); C.mode = b.dataset.m; saveC(); consoleAll(); };
  $('cReset').onclick = () => { delete C.drafts[dKey()]; saveC(); consoleAll(); cMsg(C.mode === 'trace' ? 'Cleared.' : 'Back to the original.'); };
  $('cCopy').onclick = async () => { const t = C.mode === 'trace' ? cCur.text : ed.value; try { await navigator.clipboard.writeText(t); cMsg('Copied.'); } catch { ed.select(); cMsg('Copy was blocked: the text is selected instead.'); } };
  $('cSave').onclick = () => {
    const t = ed.value.replace(/\s+$/, ''); if (!t.trim()) return cMsg('Write something first.'); if (C.phrases.includes(t)) return cMsg('Already in My phrases.');
    if (C.src === 'new') delete C.drafts[dKey()];
    C.phrases.push(t); C.src = 'ph:' + (C.phrases.length - 1); saveC(); consoleAll(); cMsg('Saved to My phrases. Switch to Trace to practise it.');
  };
  $('cAdd').onclick = () => {
    const lines = ed.value.split('\n').map((l) => (l.match(/\[([^\]]+)\]/) || [, l.trim()])[1].trim()).filter((l) => l && !l.startsWith('//')).slice(0, 30);
    if (!lines.length) return cMsg('Nothing to add.');
    const x0 = state.nodes.length ? Math.max(...state.nodes.map((n) => n.x + W(n))) + 60 : 20, y0 = state.nodes.length ? Math.max(5, Math.min(...state.nodes.map((n) => n.y))) : 10;
    lines.forEach((t, k) => {
      const w = t.split(/\s+/)[0], id = lib[w] ? w : refFromText(t), y = y0 + k * 60;
      if (id) add(id, x0, y, undefined, lib[id].maxclass === 'newobj' ? t : lib[id].syntax);
      else if (/^[\d.$-]/.test(w)) add('message', x0, y, 'Message', t);
      else add('idea', x0, y, t, t);
    });
    commit(`Added ${lines.length} box${lines.length > 1 ? 'es' : ''} from the console. Undo takes them away.`); showTab('patch');
    Object.assign(view, { x: 16 - x0 * view.z, y: 16 - y0 * view.z }); applyView();
  };
  $('cPhrases').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del !== undefined) {
      const k = +b.dataset.del; if (delArm !== k) { delArm = k; return renderPhrases(); }
      C.phrases.splice(k, 1); const j = C.src.startsWith('ph:') ? +C.src.slice(3) : -1;
      if (j === k) C.src = 'new'; else if (j > k) C.src = 'ph:' + (j - 1);
      saveC(); consoleAll(); return cMsg('Phrase deleted.');
    }
    C.src = b.dataset.ph === 'new' ? 'new' : 'ph:' + b.dataset.ph; saveC(); consoleAll();
  };
  ed.addEventListener('input', cInput);
  ed.addEventListener('keyup', cAssist); ed.addEventListener('click', cAssist);
  document.addEventListener('selectionchange', () => { if (document.activeElement === ed) cAssist(); });
  ed.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); ed.setRangeText('  ', ed.selectionStart, ed.selectionEnd, 'end'); cInput(); } });
  // Symbol row: only on touch screens while typing. Phone keyboards have no Tab, and ~ [ ] { } $ sit two pages deep.
  ed.addEventListener('focus', () => { $('cKeys').hidden = !coarse.matches; });
  ed.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== ed) $('cKeys').hidden = true; }, 150));
  const keyAct = (e) => {
    const b = e.target.closest('button'); if (!b) return; e.preventDefault();
    const t = C.mode === 'practice' ? $('pEd') : ed;
    t.setRangeText(b.dataset.k, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input'));
  };
  // The Practice editor shares the symbol row.
  $('pEd').addEventListener('focus', () => { $('cKeys').hidden = !coarse.matches; });
  $('pEd').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('pEd')) $('cKeys').hidden = true; }, 150));
  $('cKeys').addEventListener('touchstart', keyAct, { passive: false });
  $('cKeys').addEventListener('mousedown', keyAct);
}
initConsole();
