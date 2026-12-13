#!/usr/bin/env node
// FIELD LAB local server. Node built-ins only, bound to 127.0.0.1.
//   GET  /                 the Lab (tools/lab/)
//   GET  /api/state        sessions/lab-state.json (404 if none yet)
//   PUT  /api/state        save state; also writes sessions/lab-context.md for Claude
//   GET  /api/events       Server-Sent Events: state (file changed on disk), max (OSC from Max), osc (link status)
//   POST /api/build        write patches/generated/<title>.maxpat and return the check
//   POST /api/osc          {address, args} -> OSC to Max on udp 127.0.0.1:7400
// Max -> Lab: OSC to udp 127.0.0.1:7401, logged to sessions/max-log.jsonl.
import http from 'node:http';
import dgram from 'node:dgram';
import { createHash } from 'node:crypto';
import { readFile, writeFile, rename, appendFile, stat, truncate, mkdir } from 'node:fs/promises';
import { existsSync, watch } from 'node:fs';
import { dirname, join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validState } from './lab/library.mjs';
import { contextText } from './lab/patch.mjs';
import { build } from './gen-maxpat.mjs';
import { encode, decode } from './osc.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LAB = join(ROOT, 'tools/lab');
const SESS = join(ROOT, 'sessions');
const STATE = join(SESS, 'lab-state.json');
const CONTEXT = join(SESS, 'lab-context.md');
const MAXLOG = join(SESS, 'max-log.jsonl');
const HOST = '127.0.0.1';
const PORT = +(process.env.LAB_PORT || 5177);
const TO_MAX = +(process.env.LAB_TO_MAX || 7400);
const FROM_MAX = +(process.env.LAB_FROM_MAX || 7401);
const TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };

await mkdir(SESS, { recursive: true });
const hash = (s) => createHash('sha1').update(s).digest('hex');
let lastHash = existsSync(STATE) ? hash(await readFile(STATE, 'utf8')) : '';
const clients = new Set();
const send = (event, data) => { const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`; for (const c of clients) c.write(msg); };
let maxSeen = 0;

async function saveState(text) {
  const s = JSON.parse(text);
  if (!validState(s)) throw new Error('State failed validation');
  const pretty = JSON.stringify(s, null, 2) + '\n';
  lastHash = hash(pretty);
  await writeFile(STATE + '.tmp', pretty);
  await rename(STATE + '.tmp', STATE);
  await writeFile(CONTEXT, contextText(s) + '\n');
}

// Someone else (Claude, an editor) changed the state file: tell the Lab.
let debounce;
watch(SESS, (_, file) => {
  if (file !== 'lab-state.json') return;
  clearTimeout(debounce);
  debounce = setTimeout(async () => {
    try {
      const text = await readFile(STATE, 'utf8');
      const h = hash(text);
      if (h === lastHash) return;
      const s = JSON.parse(text);
      if (!validState(s)) { send('error', { message: 'lab-state.json on disk failed validation; not loaded' }); return; }
      lastHash = h;
      await writeFile(CONTEXT, contextText(s) + '\n');
      send('state', { from: 'disk', hash: h });
    } catch (e) { send('error', { message: 'Could not read lab-state.json: ' + e.message }); }
  }, 120);
});

const body = (req) => new Promise((ok, no) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 4e6) { no(new Error('Too large')); req.destroy(); } }); req.on('end', () => ok(b)); });
const json = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

// UDP: one socket to send to Max, one to hear from Max.
const out = dgram.createSocket('udp4');
const inn = dgram.createSocket('udp4');
inn.on('message', async (buf) => {
  try {
    const m = decode(buf);
    maxSeen = Date.now();
    send('max', { ...m, t: maxSeen });
    if (!m.address.startsWith('/xy/out')) await logMax(m);   // pad echo is too chatty to log
  } catch (e) { send('error', { message: 'Bad OSC from Max: ' + e.message }); }
});
inn.on('error', (e) => console.warn(`UDP ${FROM_MAX}: ${e.message} (Max -> Lab disabled)`));
inn.bind(FROM_MAX, HOST);
async function logMax(m) {
  try { if ((await stat(MAXLOG)).size > 1e6) await truncate(MAXLOG, 0); } catch {}
  await appendFile(MAXLOG, JSON.stringify({ t: new Date().toISOString(), ...m }) + '\n');
}
setInterval(() => send('osc', { toMax: TO_MAX, fromMax: FROM_MAX, lastFromMax: maxSeen }), 2000);

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}`);
  try {
    // Reject cross-site requests: only pages served from this server may write.
    const origin = req.headers.origin;
    if (req.method !== 'GET' && origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) return json(res, 403, { error: 'Origin not allowed' });

    if (url.pathname === '/api/state' && req.method === 'GET') {
      if (!existsSync(STATE)) return json(res, 404, { error: 'No state yet' });
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(await readFile(STATE));
    }
    if (url.pathname === '/api/state' && req.method === 'PUT') { await saveState(await body(req)); return json(res, 200, { ok: true, hash: lastHash }); }
    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`event: hello\ndata: ${JSON.stringify({ hash: lastHash, toMax: TO_MAX, fromMax: FROM_MAX })}\n\n`);
      clients.add(res); req.on('close', () => clients.delete(res));
      return;
    }
    if (url.pathname === '/api/build' && req.method === 'POST') {
      const s = JSON.parse(await readFile(STATE, 'utf8'));
      const r = build(s, undefined, url.searchParams.get('force') === '1');
      return json(res, 200, { ...r, file: r.file.slice(ROOT.length + 1) });
    }
    if (url.pathname === '/api/osc' && req.method === 'POST') {
      const { address, args } = JSON.parse(await body(req));
      const buf = encode(address, Array.isArray(args) ? args.slice(0, 32) : []);
      out.send(buf, TO_MAX, HOST);
      return json(res, 200, { ok: true });
    }
    if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
    const file = resolve(LAB, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(LAB + sep) || !existsSync(file)) return json(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(await readFile(file));
  } catch (e) { json(res, 400, { error: e.message }); }
}).listen(PORT, HOST, () => {
  console.log(`FIELD LAB  http://${HOST}:${PORT}`);
  console.log(`state      ${STATE.slice(ROOT.length + 1)}  (Claude reads and edits this)`);
  console.log(`OSC        Lab -> Max udp ${TO_MAX} · Max -> Lab udp ${FROM_MAX}`);
});
