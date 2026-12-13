// Minimal OSC 1.0 encode/decode (int32 i, float32 f, string s). Enough for Max udpsend/udpreceive.
// OSC strings are null-terminated and padded to a multiple of 4 bytes.
const pad4 = (n) => (n + 4) & ~3;

function oscString(s) {
  const raw = Buffer.from(String(s), 'utf8');
  const out = Buffer.alloc(pad4(raw.length));
  raw.copy(out);
  return out;
}

export function encode(address, args = []) {
  if (typeof address !== 'string' || !address.startsWith('/')) throw new Error('OSC address must start with /');
  let tags = ',';
  const parts = [];
  for (const a of args) {
    if (typeof a === 'number' && Number.isInteger(a)) { tags += 'i'; const b = Buffer.alloc(4); b.writeInt32BE(a); parts.push(b); }
    else if (typeof a === 'number') { if (!Number.isFinite(a)) throw new Error('OSC float must be finite'); tags += 'f'; const b = Buffer.alloc(4); b.writeFloatBE(a); parts.push(b); }
    else { tags += 's'; parts.push(oscString(a)); }
  }
  return Buffer.concat([oscString(address), oscString(tags), ...parts]);
}

function readString(buf, at) {
  const end = buf.indexOf(0, at);
  if (end < 0) throw new Error('Unterminated OSC string');
  return [buf.toString('utf8', at, end), pad4(end - at) + at];
}

export function decode(buf) {
  let [address, at] = readString(buf, 0);
  if (address === '#bundle') throw new Error('OSC bundles are not supported');
  let tags = ',';
  if (at < buf.length) [tags, at] = readString(buf, at);
  const args = [];
  for (const t of tags.slice(1)) {
    if (t === 'i') { args.push(buf.readInt32BE(at)); at += 4; }
    else if (t === 'f') { args.push(Number(buf.readFloatBE(at).toPrecision(7))); at += 4; }
    else if (t === 's') { let s; [s, at] = readString(buf, at); args.push(s); }
    else throw new Error('Unsupported OSC type ' + t);
  }
  return { address, args };
}
