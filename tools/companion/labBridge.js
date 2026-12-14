// ---------- Lab bridge: only in the desktop Lab build (IN_LAB) ----------
// The canvas, Math and Console are the companion's own code. This adds what only the desktop has:
// the patch saved to sessions/lab-state.json through the local server (so Claude Code can read and edit it),
// live reloads when the file changes, the side panel (inspector, check and build, translation, Max link,
// notes with Claude) and the Handbook tab.
var labReady = false;   // var: render() calls labRender() before this file has run
let labLost = false, labSaveTimer = null, labPanelTimer = null, labKey = '', labRef = null, labTr = 'msg', labFirst = true;
const labLines = [];

// ---- server sync ----
function labSetFile(text, dot) { $('dotFile').className = 'dot' + (dot ? ' ' + dot : ''); $('fileState').textContent = text; }
function labPush() { if (!labReady) return; clearTimeout(labSaveTimer); labSetFile('Saving…'); labSaveTimer = setTimeout(labPut, 250); }
async function labPut() {
  try {
    const r = await fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state) });
    if (!r.ok) throw new Error((await r.json()).error);
    labSetFile('Saved', 'on');
  } catch (e) { labSetFile('Not saved: ' + e.message, 'bad'); }
}
async function labFlush() { clearTimeout(labSaveTimer); await labPut(); }
async function labPull(note) {
  const r = await fetch('/api/state', { cache: 'no-store' });
  if (r.status === 404) return false;
  const s = await r.json();
  s.notes ||= []; s.collection ||= [];
  if (!validState(s)) { labSetFile('lab-state.json failed validation', 'bad'); return true; }
  if (note) { hist.push(snapJSON); fut.length = 0; }   // Claude's edit can be undone like your own
  stopSim(); state = s; snapJSON = JSON.stringify(state);
  if (sel?.type === 'node' && !node(sel.id)) sel = null;
  if (sel?.type === 'edge' && !state.edges[sel.k]) sel = null;
  render(); if (labFirst) { labFirst = false; fit(); }
  if (note) { labSetFile(note, 'on'); status('The patch changed on disk (probably Claude). Reloaded. Undo reverses it.'); }
  return true;
}
function labEvents() {
  const es = new EventSource('/api/events');
  // After a dropped connection, the file may have changed meanwhile: read it again.
  es.addEventListener('hello', () => { if (labLost) { labLost = false; labPull('Reconnected'); } else labSetFile('Saved', 'on'); });
  es.addEventListener('state', () => labPull('Updated by Claude'));
  es.addEventListener('max', (ev) => labFromMax(JSON.parse(ev.data)));
  es.addEventListener('osc', (ev) => {
    const d = JSON.parse(ev.data), ago = d.lastFromMax ? (Date.now() - d.lastFromMax) / 1000 : Infinity;
    $('dotMax').className = 'dot' + (ago < 5 ? ' on' : '');
    $('maxState').textContent = ago < 5 ? 'Max connected' : ago < 60 ? `Max heard ${Math.round(ago)} s ago` : 'Max not connected';
  });
  es.addEventListener('error', (ev) => { if (ev.data) status(JSON.parse(ev.data).message); });
  es.onerror = () => { labLost = true; labSetFile(es.readyState === EventSource.CLOSED ? 'Server not running: npm run lab' : 'Lost the server, retrying…', 'bad'); };
}

// ---- side panel ----
function labRender() { if (!labReady) return; clearTimeout(labPanelTimer); labPanelTimer = setTimeout(labPanel, 60); }
function labShow() { labRef = null; labPanel(); $('labInspect').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
function labPanel() {
  const key = snapJSON + '|' + JSON.stringify(sel) + '|' + labRef + '|' + labTr;
  if (key === labKey) return; labKey = key;
  labInspector(); labCheck(); labTranslate(); labNotes();
}
const labPorts = (e) => `<div class="lports"><span class="muted">Inlets</span><span>${e.inputs.map((p, i) => `${i + 1} ${esc(p.label.replace(/ \((hot|cold)\)/, ''))} · ${p.domain === 'signal' ? 'signal' : inletKind(p, i)}`).join('<br>') || 'none'}</span><span class="muted">Outlets</span><span>${e.outputs.map((p, i) => `${i + 1} ${esc(p.label)}${p.domain === 'signal' ? ' · signal' : ''}`).join('<br>') || 'none'}</span></div>`;
// A box drawn the way the canvas draws it: faces for UI objects, text for the rest.
function labBox(e, syntax, name) {
  const fake = { id: -1, ref: e.id, syntax: syntax ?? e.syntax, name: name || e.name, x: 0, y: 0 };
  const f = UI_SIZE[e.maxclass] ? face(fake) : '';
  return `<span class="lbox${UI_SIZE[e.maxclass] ? ' ui' : e.maxclass === 'message' ? ' msg' : ''}">${f || esc(fake.syntax || e.maxclass)}</span>`;
}
const labLane = (tag, body) => `<div class="llane"><b>${tag}</b><div>${body}</div></div>`;
function labStart() {
  return `<div class="kind">Start here</div><h3>How to read a patch</h3>
    <p>Each box is a Max object. Messages flow down the wires, from outlets on the bottom edge to inlets on the top edge. Click a box or wire to read it three ways here.</p>
    <ol class="steps"><li>Modules loads a ready-made patch; + adds boxes and devices.</li><li>Drag from an outlet to an inlet to wire it. Wires turn green, amber or red with the reason.</li><li>Click a box: see Max, Script and Message.</li><li>Play tries it, with sound. Build .maxpat writes a real patch file.</li></ol>
    <p class="muted">Two fingers or the wheel move the view; ⌘ + wheel zooms. Dragging on empty space selects. ⌘Z undoes, ⇧⌘Z redoes.</p>`;
}
function labInspector() {
  const box = $('labInspect');
  if (labRef && lib[labRef]) {
    const e = lib[labRef];
    box.innerHTML = `<div class="kind">From the handbook · ${esc(e.cat)}</div><h3>${esc(e.name)}</h3><p>${esc(e.meaning)}</p>
      ${labLane('Max', labBox(e) + labPorts(e))}${labLane('Script', `<pre>${esc(e.js)}</pre>`)}${labLane('Message', `<code>${esc(e.msg.in)}</code> → <code>${esc(e.syntax.split(' ')[0])}</code> → <code>${esc(e.msg.out)}</code>`)}
      <dl><dt>Arguments</dt><dd>${esc(e.args)}</dd></dl>${labRelated(e)}
      <div class="row"><button data-la="addref">Add to patch</button><button data-la="collectref">Collect</button><button data-la="copyref">Copy</button></div>`;
    return;
  }
  if (sel?.type === 'nodes') { box.innerHTML = `<div class="kind">Selection</div><h3>${sel.ids.length} boxes</h3><p>Drag any of them to move them all.</p><div class="row"><button data-la="delmulti">Delete them</button></div>`; return; }
  if (sel?.type === 'edge' && state.edges[sel.k]) return labEdge(box, state.edges[sel.k], sel.k);
  const n = sel?.type === 'node' && node(sel.id);
  if (!n) { box.innerHTML = labStart(); return; }
  const e = entryOf(n), feed = state.edges.some((x) => x.b === n.id && x.i === 0 && x.on !== false);
  const rv = feed && n.ref !== 'idea' ? rangeView(traceInto(state, n, 0)) : null;
  box.innerHTML = `<div class="kind">In this patch · ${esc(e.cat)} · ${e.maxclass === 'newobj' ? 'object box' : esc(e.maxclass) + ' box'}</div><h3>${esc(n.name)}</h3><p>${esc(e.meaning)}</p>
    ${labLane('Max', (n.ref === 'idea' ? `<span class="lbox">${esc(n.name)}</span>` : labBox(e, n.syntax, n.name)) + labPorts(e))}
    ${labLane('Script', `<pre>${esc(e.js)}</pre>`)}${labLane('Message', `<code>${esc(e.msg.in)}</code> → <code>${esc((n.syntax || '').split(' ')[0])}</code> → <code>${esc(e.msg.out)}</code>`)}
    ${labLane('In Audulus', esc(AU[n.ref] || 'No direct Audulus node: sketch it with Expression nodes.'))}
    ${rv ? `<h4>Range into inlet 1</h4>${rv.html}` : ''}
    <dl><dt>Arguments</dt><dd>${esc(e.args)}</dd></dl>${labRelated(e)}
    <label>Name (your label)<input id="liName" value="${esc(n.name)}"></label>
    <label>${n.ref === 'idea' ? 'Idea text' : 'Object text, as typed in Max'}<input id="liText" class="mono" value="${esc(n.syntax)}" spellcheck="false"></label>
    <label>Notes<textarea id="liDesc" rows="2">${esc(n.desc || '')}</textarea></label>
    <label class="lcheck"><input type="checkbox" id="liOn" ${n.on !== false ? 'checked' : ''}> Include in build</label>
    <div class="row"><button data-la="trace">Trace in console</button><button data-la="dup">Duplicate</button><button data-la="collect">Collect</button><button data-la="copy">Copy</button><button data-la="del">Delete</button></div>`;
  rv?.bind(box);
  $('liName').onchange = (ev) => { n.name = ev.target.value.trim() || n.name; commit('Renamed.'); };
  $('liText').onchange = (ev) => { const lost = retext(n, ev.target.value.trim()); mem.delete(n.id); commit(lost ? `Changed. ${lost} wire${lost > 1 ? 's' : ''} no longer fit and were removed.` : 'Changed.'); };
  $('liDesc').onchange = (ev) => { n.desc = ev.target.value; commit(); };
  $('liOn').onchange = (ev) => { n.on = ev.target.checked; commit(n.on ? 'Included in the build.' : 'Left out of the build.'); };
}
function labRelated(e) {
  const r = (e.related || []).filter((x) => lib[x]);
  return r.length ? `<div class="kind">Goes well with</div><div class="chips">${r.map((x) => `<button data-ref="${esc(x)}">${esc(lib[x].syntax.split(' ')[0])}</button>`).join('')}</div>` : '';
}
function labEdge(box, x, k) {
  const A = node(x.a), B = node(x.b), oa = outs(A)[x.o], ib = ins(B)[x.i], signal = oa?.domain === 'signal', kind = ib ? inletKind(ib, x.i) : '';
  const r = rateCable(state, A, x.o, B, x.i, { existing: true }), tr = messageTrace({ ...state, edges: [x] })[0];
  const head = { good: '✓ Makes sense', maybe: '! Could work, check this', bad: '✕ Won\'t work' }[r.level];
  const rv = rangeView(traceInto(state, B, x.i));
  box.innerHTML = `<div class="kind">Wire · ${signal ? 'signal (audio)' : 'message'}</div><h3>${esc(A.name)} → ${esc(B.name)}</h3>
    <p>${signal ? `Audio flows from ${esc(A.name)} into ${esc(B.name)} every sample. Nothing is "sent"; it is always on.`
      : `${esc(A.name)} sends "${esc(oa?.label || '?')}" into ${esc(B.name)}, inlet ${x.i + 1}. ` + (kind === 'hot' ? 'That inlet is hot: the box sends as soon as this arrives.' : 'That inlet is cold: the value is stored and used the next time the hot inlet fires.')}</p>
    ${labLane('Max', `${labBox(entryOf(A), A.syntax, A.name)} <span class="muted">outlet ${x.o + 1} → inlet ${x.i + 1}</span> ${labBox(entryOf(B), B.syntax, B.name)}`)}
    ${labLane('Script', `<pre>p.connect(n${A.id}, ${x.o}, n${B.id}, ${x.i});</pre>`)}
    ${tr ? labLane('Message', `<code>${esc(tr.message)}</code> <span class="muted">· ${esc(tr.kind || '')}</span>`) : ''}
    <div class="verdict ${r.level}"><b>${head}</b>${r.reasons.map((s) => `<p>${esc(s)}</p>`).join('')}${r.fixes.length ? `<div class="row">${r.fixes.map((f, j) => `<button class="fix" data-efix="${j}">${esc(f.label)}</button>`).join('')}</div>` : ''}</div>
    <h4>Range along this wire</h4>${rv.html}
    <div class="row"><button data-la="eoff">${x.on === false ? 'Turn on' : 'Turn off'}</button><button data-la="edel">Delete wire</button></div>`;
  rv.bind(box);
  box.querySelectorAll('[data-efix]').forEach((f) => { f.onclick = () => applyFix(r.fixes[+f.dataset.efix], { a: x.a, o: x.o, b: x.b, i: x.i, k }); });
}
const labTicket = (e, n) => [n ? n.name : e.name, `Max: [${n ? n.syntax : e.syntax}] (${e.maxclass})`, `Message: ${e.msg.in} -> ${e.msg.out}`, `Script:\n${e.js}`, `Meaning: ${e.meaning}`, `Arguments: ${e.args}`, n?.desc ? 'Note: ' + n.desc : ''].filter(Boolean).join('\n');
async function labCopy(text, what) { try { await navigator.clipboard.writeText(text); status(`Copied ${what}.`); } catch { status('Copy was blocked by the browser.'); } }
function labCollect(title, text) { state.collection ||= []; state.collection.push({ title, text }); commit(`Collected "${title}". It's in Notes with Claude, and Claude can read it.`); }
function labAct(a) {
  const n = sel?.type === 'node' && node(sel.id), x = sel?.type === 'edge' && state.edges[sel.k], e = labRef && lib[labRef];
  if (a === 'addref' && e) { const [cx, cy] = free(...center()); const m = add(e.id, cx, cy); sel = { type: 'node', id: m.id }; labRef = null; showTab('patch'); return commit(`Added ${m.name}. Drag its bottom tab to wire it.`); }
  if (a === 'collectref' && e) return labCollect(e.name, labTicket(e));
  if (a === 'copyref' && e) return labCopy(labTicket(e), e.name);
  if (a === 'delmulti') return deleteSelected();
  if (n) {
    if (a === 'trace') { C.src = 'max:' + n.id; C.mode = 'trace'; saveC(); return showTab('console'); }
    if (a === 'dup') { const m = add(n.ref, n.x + 30, n.y + 40, n.name, n.syntax); sel = { type: 'node', id: m.id }; return commit('Duplicated.'); }
    if (a === 'collect') return labCollect(n.name, labTicket(entryOf(n), n));
    if (a === 'copy') return labCopy(labTicket(entryOf(n), n), n.name);
    if (a === 'del') { state.nodes = state.nodes.filter((m) => m !== n); state.edges = state.edges.filter((m) => m.a !== n.id && m.b !== n.id); sel = null; return commit('Deleted. Undo brings it back.'); }
  }
  if (x) {
    if (a === 'eoff') { x.on = x.on === false; return commit(); }
    if (a === 'edel') { state.edges.splice(sel.k, 1); sel = null; return commit('Wire deleted. Undo puts it back.'); }
  }
}

// ---- check and build ----
function labCheck() {
  const l = issues(), rep = checkPatch(state), other = rep.errors.filter((s) => !s.includes(' → ')), count = l.length + other.length;
  $('labCheckList').innerHTML = (count ? `<div class="checkhead">${count} thing${count > 1 ? 's' : ''} to check</div>` : '<div class="ok">✓ Nothing to check</div>')
    + other.map((s) => `<div class="issue bad">✕ ${esc(s)}</div>`).join('')
    + l.map((x, j) => `<div class="issue ${x.r.level}"><button class="issuehead" data-cgo="${x.k}">${x.r.level === 'bad' ? '✕' : '!'} ${esc(x.A.name)} → ${esc(x.B.name)}, inlet ${x.e.i + 1}</button><p>${esc(x.r.reasons.join(' '))}</p>${x.r.fixes.length ? `<div class="row">${x.r.fixes.map((f, i) => `<button class="fix" data-ci="${j}" data-cf="${i}">${esc(f.label)}</button>`).join('')}</div>` : ''}</div>`).join('')
    + rep.notes.map((s) => `<div class="muted small">${esc(s)}</div>`).join('');
  $('labCheckList').querySelectorAll('[data-ci]').forEach((b) => { b.onclick = () => { const x = l[+b.dataset.ci]; applyFix(x.r.fixes[+b.dataset.cf], { a: x.e.a, o: x.e.o, b: x.e.b, i: x.e.i, k: x.k }); }; });
}
async function labBuild() {
  await labFlush();
  const rep = $('labReport'); rep.innerHTML = '<span class="muted">Building…</span>';
  try {
    const r = await (await fetch('/api/build', { method: 'POST' })).json();
    if (r.error) throw new Error(r.error);
    rep.innerHTML = `<div class="${r.ok ? 'ok' : 'err'}">${r.written ? 'Wrote ' + esc(r.file) : 'Not written: fix the problems below first.'}</div>`
      + r.errors.map((s) => `<div class="err">✕ ${esc(s)}</div>`).join('') + r.warnings.map((s) => `<div class="warn">! ${esc(s)}</div>`).join('') + (r.notes || []).map((s) => `<div class="muted">${esc(s)}</div>`).join('');
  } catch (e) { rep.innerHTML = `<div class="err">Build failed: ${esc(e.message)}</div>`; }
}

// ---- translation ----
const LAB_TR = { msg: 'Every wire, in the order it was made, as the message it carries.', max: 'The .maxpat file Build writes.', js: 'The same patch as v8 scripting. Paste into a [v8] in an empty patcher, then send it "build".' };
const labTrText = () => labTr === 'max' ? JSON.stringify(toMaxpat(state), null, 2) : labTr === 'js' ? toV8Builder(state) : messageTrace(state).map((m) => `${m.from} out ${m.outlet} -> ${m.message} -> ${m.to} in ${m.inlet} (${m.kind})`).join('\n');
function labTranslate() {
  $('labTrSeg').querySelectorAll('[data-tr]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tr === labTr));
  $('labTrNote').textContent = LAB_TR[labTr];
  if (labTr !== 'msg') { $('labTrBody').innerHTML = `<pre>${esc(labTrText())}</pre>`; return; }
  const rows = messageTrace(state);
  $('labTrBody').innerHTML = rows.length ? `<table class="trace"><tr><th>From</th><th>Message</th><th>To</th><th>Effect</th></tr>${rows.map((m) => `<tr><td>${esc(m.from.replace(/^N\d+ /, ''))} · out ${m.outlet}</td><td class="msg${m.domain === 'signal' ? ' sig' : ''}">${esc(m.message)}</td><td>${esc(m.to.replace(/^N\d+ /, ''))} · in ${m.inlet}</td><td>${m.kind === 'hot' ? 'makes it send' : m.kind === 'cold' ? 'stored' : 'flows'}</td></tr>`).join('')}</table>` : '<p class="muted">No wires yet.</p>';
}

// ---- Max link (OSC through the server) ----
let labPadPending = null, labPadBusy = false;
function labSendXY(x, y) {
  labPadPending = [x, y]; if (labPadBusy) return; labPadBusy = true;
  requestAnimationFrame(async () => {
    const [px, py] = labPadPending; labPadPending = null;
    try { await fetch('/api/osc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: '/xy', args: [px, py] }) }); } catch {}
    labPadBusy = false; if (labPadPending) labSendXY(...labPadPending);
  });
}
function labFromMax(m) {
  if (m.address === '/xy/out' && m.args.length >= 2) {
    const [x, y] = m.args, echo = $('echo'); echo.hidden = false; echo.style.left = x * 100 + '%'; echo.style.top = (1 - y) * 100 + '%';
    $('padBack').textContent = `back ${(+x).toFixed(3)} ${(+y).toFixed(3)}`; return;
  }
  labLines.unshift(`${new Date(m.t).toLocaleTimeString('en-AU')}  ${m.address} ${m.args.join(' ')}`); labLines.length = Math.min(labLines.length, 40);
  $('maxLog').innerHTML = labLines.map((l) => `<div>${esc(l)}</div>`).join('');
}
function labPad() {
  const pad = $('pad'), you = $('you');
  const at = (ev) => { const r = pad.getBoundingClientRect(); return [+Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)).toFixed(4), +Math.min(1, Math.max(0, 1 - (ev.clientY - r.top) / r.height)).toFixed(4)]; };
  const move = (ev) => { const [x, y] = at(ev); you.style.left = x * 100 + '%'; you.style.top = (1 - y) * 100 + '%'; $('padOut').textContent = `sent /xy ${x.toFixed(3)} ${y.toFixed(3)}`; labSendXY(x, y); };
  pad.onpointerdown = (ev) => { pad.setPointerCapture(ev.pointerId); move(ev); pad.onpointermove = move; };
  pad.onpointerup = pad.onpointercancel = () => { pad.onpointermove = null; };
  you.style.left = '50%'; you.style.top = '50%';
}

// ---- notes with Claude ----
function labNotes() {
  const notes = state.notes || [], col = state.collection || [];
  $('labNotes').innerHTML = [...notes].map((x, i) => [x, i]).reverse().map(([x, i]) => `<div class="note${x.kind === 'Claude' ? ' claude' : ''}"><div class="who"><span>${esc(x.kind)}</span><button class="quiet" data-nrm="${i}">Remove</button></div><div>${esc(x.text)}</div></div>`).join('')
    + (col.length ? `<div class="kind">Collected (${col.length})</div>` + col.map((x, i) => `<div class="note"><div class="who"><span>${esc(x.title)}</span><button class="quiet" data-ccp="${i}">Copy</button><button class="quiet" data-crm="${i}">Remove</button></div></div>`).join('') : '');
}

// ---- Handbook ----
function labCards() {
  const q = $('bookSearch').value.toLowerCase(), cat = $('bookCat').value;
  const list = entries.filter((e) => (cat === 'All' || e.cat === cat) && JSON.stringify(e).toLowerCase().includes(q));
  $('bookCards').innerHTML = list.map((e) => `<button class="card${labRef === e.id ? ' on' : ''}" data-card="${esc(e.id)}"><div class="cardtop">${labBox(e)}<span class="muted small">${esc(e.cat)}</span></div><strong>${esc(e.name)}</strong><p>${esc(e.meaning)}</p><code>${esc(e.msg.in)} → ${esc(e.msg.out)}</code></button>`).join('') || '<p class="muted">Nothing matches.</p>';
}

// ---- wiring up ----
function labInit() {
  $('bookCat').innerHTML = ['All', ...new Set(entries.map((e) => e.cat))].map((c) => `<option>${esc(c)}</option>`).join('');
  $('bookSearch').oninput = labCards; $('bookCat').onchange = labCards;
  $('bookCards').onclick = (ev) => { const c = ev.target.closest('[data-card]'); if (!c) return; labRef = c.dataset.card; labCards(); labPanel(); };
  $('labAside').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.la) return labAct(b.dataset.la);
    if (b.dataset.ref) { labRef = b.dataset.ref; return labPanel(); }
    if (b.dataset.cgo !== undefined) { sel = { type: 'edge', k: +b.dataset.cgo }; labRef = null; return render(); }
    if (b.dataset.tr) { labTr = b.dataset.tr; return labPanel(); }
    if (b.dataset.nrm !== undefined) { state.notes.splice(+b.dataset.nrm, 1); return commit(); }
    if (b.dataset.crm !== undefined) { state.collection.splice(+b.dataset.crm, 1); return commit(); }
    if (b.dataset.ccp !== undefined) { const x = state.collection[+b.dataset.ccp]; return labCopy(x.text, x.title); }
  });
  $('labBuild').onclick = labBuild;
  $('labTrCopy').onclick = () => labCopy(labTrText(), { msg: 'the messages', max: 'the Max patch', js: 'the v8 script' }[labTr]);
  $('labNoteAdd').onclick = () => { const t = $('labDraft').value.trim(); if (!t) return; state.notes ||= []; state.notes.push({ kind: $('labNoteKind').value, text: t }); $('labDraft').value = ''; commit('Note added. Claude reads it from lab-state.json.'); };
  $('labBackup').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })); a.download = 'field-lab-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('labImport').onclick = () => $('labFile').click();
  $('labFile').onchange = async () => {
    try { const s = JSON.parse(await $('labFile').files[0].text()); s.notes ||= []; s.collection ||= []; if (!validState(s)) throw Error('not a Field lab backup');
      if (confirm('Replace everything with this backup? Undo reverses it.')) { stopSim(); state = s; sel = null; commit('Backup imported.'); fit(); } }
    catch (e) { status('Could not import: ' + e.message); }
    $('labFile').value = '';
  };
  // Single box or wire: Delete removes it (the companion already handles a multi-selection).
  document.addEventListener('keydown', (ev) => {
    if (ev.target.closest('input,textarea,select') || !$('sheet').hidden) return;
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && (sel?.type === 'node' || sel?.type === 'edge')) { ev.preventDefault(); labAct(sel.type === 'node' ? 'del' : 'edel'); }
  });
  labPad(); labCards();
  labReady = true; labPanel();
  labEvents();
  labPull().then(async (found) => { if (!found) { state = { ...fromRecipe(recipes[0]) }; snapJSON = JSON.stringify(state); render(); fit(); await labFlush(); } });
}
labInit();
