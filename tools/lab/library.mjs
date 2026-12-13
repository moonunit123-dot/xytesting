// FIELD LAB library: one source of truth for the browser Lab, the .maxpat generator and the tests.
// Each entry maps one Max object three ways:
//   max  - the box you type in Max (maxclass + object text)
//   js   - the same idea written in v8 JavaScript (or why it must stay a Max object)
//   msg  - what travels down the cable, written the way Max's print would show it
// Signatures follow the Max 8/9 reference. Verify against installed help before relying on them.

export const p = (label, domain = 'message') => ({ label, domain });
export const entries = [];
const E = (o) => entries.push({ related: [], ...o });

// --- Boxes -----------------------------------------------------------------
E({ id: 'number', name: 'Integer number box', key: 'I', cat: 'Boxes', maxclass: 'number', syntax: 'number',
  meaning: 'Shows and sends a whole number. Drag or type to change it.', args: 'Inspector: minimum, maximum.',
  inputs: [p('value')], outputs: [p('integer')],
  msg: { in: '60', out: '60' },
  js: 'outlet(0, Math.trunc(v));  // ints are just numbers in JS',
  related: ['int', 'scale'] });
E({ id: 'flonum', name: 'Float number box', key: 'F', cat: 'Boxes', maxclass: 'flonum', syntax: 'flonum',
  meaning: 'Shows and sends a decimal number.', args: 'Inspector: range and display.',
  inputs: [p('value')], outputs: [p('float')],
  msg: { in: '0.735', out: '0.735' },
  js: 'outlet(0, v);  // JS has one number type; Max sees a float',
  related: ['float', 'pack', 'scale'] });
E({ id: 'message', name: 'Message box', key: 'M', cat: 'Boxes', maxclass: 'message', syntax: '1000. 50',
  meaning: 'Holds a fixed message and sends it when clicked or banged.', args: 'Contents are data, not arguments.',
  inputs: [p('bang / set')], outputs: [p('message')],
  msg: { in: 'bang', out: '1000. 50' },
  js: 'outlet(0, [1000., 50]);  // a list is an array',
  related: ['pack', 'line~'] });
E({ id: 'button', name: 'Button', key: 'B', cat: 'Boxes', maxclass: 'button', syntax: 'button',
  meaning: 'Sends a bang when clicked or when anything arrives.', args: 'None.',
  inputs: [p('anything')], outputs: [p('bang')],
  msg: { in: 'anything', out: 'bang' },
  js: 'outlet(0, "bang");',
  related: ['metro', 'random', 'float'] });
E({ id: 'toggle', name: 'Toggle', key: 'T', cat: 'Boxes', maxclass: 'toggle', syntax: 'toggle',
  meaning: 'Switches between 0 and 1.', args: 'Inspector: non-zero value.',
  inputs: [p('value / bang')], outputs: [p('integer')],
  msg: { in: 'bang', out: '1' },
  js: 'state = state ? 0 : 1; outlet(0, state);',
  related: ['metro', 'gate'] });
E({ id: 'slider', name: 'Slider', key: 'S', cat: 'Boxes', maxclass: 'slider', syntax: 'slider',
  meaning: 'Drag to send a number, 0 to 127 by default.', args: 'Inspector: size, minimum, float output.',
  inputs: [p('value')], outputs: [p('value')],
  msg: { in: '64', out: '64' },
  js: 'outlet(0, Math.round(pos * 127));',
  related: ['scale', 'zmap'] });
E({ id: 'comment', name: 'Comment', key: 'C', cat: 'Boxes', maxclass: 'comment', syntax: 'Comment',
  meaning: 'Text on the patch. Does nothing.', args: 'Text.',
  inputs: [], outputs: [],
  msg: { in: '-', out: '-' },
  js: '// a comment',
  related: [] });

// --- Range -----------------------------------------------------------------
E({ id: 'scale', name: 'Remap range', key: 'N', cat: 'Range', maxclass: 'newobj', syntax: 'scale 0 127 0. 1.',
  meaning: 'Maps one range onto another. Values outside the input range go past the output range.',
  args: 'In min, in max, out min, out max, optional exponent.',
  inputs: [p('value'), p('in min'), p('in max'), p('out min'), p('out max'), p('exponent')], outputs: [p('value')],
  msg: { in: '64', out: '0.503937' },
  js: 'const scale = (v, a, b, c, d) => c + (v - a) / (b - a) * (d - c);',
  related: ['slider', 'clip', 'zmap', 'flonum'] });
E({ id: 'clip', name: 'Clamp range', key: 'N', cat: 'Range', maxclass: 'newobj', syntax: 'clip 0. 1.',
  meaning: 'Holds values inside a range without rescaling.', args: 'Minimum, maximum.',
  inputs: [p('value'), p('min'), p('max')], outputs: [p('value')],
  msg: { in: '1.75', out: '1.' },
  js: 'const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));',
  related: ['scale', 'zmap'] });
E({ id: 'zmap', name: 'Clipped remap', key: 'N', cat: 'Range', maxclass: 'newobj', syntax: 'zmap 0 127 0. 1.',
  meaning: 'Remaps and clips to the output range.', args: 'In min, in max, out min, out max.',
  inputs: [p('value'), p('in min'), p('in max'), p('out min'), p('out max')], outputs: [p('value')],
  msg: { in: '150', out: '1.' },
  js: 'clip(scale(v, 0, 127, 0, 1), 0, 1);',
  related: ['scale', 'clip'] });

// --- Lists -----------------------------------------------------------------
E({ id: 'pack', name: 'Pack list', key: 'N', cat: 'Lists', maxclass: 'newobj', syntax: 'pack 1000. 50',
  meaning: 'Left inlet sends the whole list. Right inlet only stores.', args: 'Start value and type per inlet. A decimal point makes it a float.',
  inputs: [p('target (hot)'), p('time (cold)')], outputs: [p('list')],
  msg: { in: '500.', out: '500. 50' },
  js: 'function msg_float(v) { if (inlet === 0) { a = v; outlet(0, [a, b]); } else b = v; }',
  related: ['pak', 'unpack', 'line~'] });
E({ id: 'pak', name: 'Pack on any change', key: 'N', cat: 'Lists', maxclass: 'newobj', syntax: 'pak 0. 0.',
  meaning: 'Any inlet sends the whole list.', args: 'Start value and type per inlet.',
  inputs: [p('X (hot)'), p('Y (hot)')], outputs: [p('list')],
  msg: { in: '0.5 (right)', out: '0. 0.5' },
  js: 'function msg_float(v) { vals[inlet] = v; outlet(0, vals); }',
  related: ['pack', 'unpack', 'v8'] });
E({ id: 'unpack', name: 'Split list', key: 'N', cat: 'Lists', maxclass: 'newobj', syntax: 'unpack f f',
  meaning: 'Splits a list into one outlet per item, right to left.', args: 'One type per item: f float, i int, s symbol.',
  inputs: [p('list')], outputs: [p('first'), p('second')],
  msg: { in: '0.35 0.8', out: '0.8 then 0.35' },
  js: 'function list(a, b) { outlet(1, b); outlet(0, a); }  // right first, like Max',
  related: ['pack', 'pak'] });

// --- Numbers ---------------------------------------------------------------
E({ id: 'float', name: 'Float store', key: 'N', cat: 'Numbers', maxclass: 'newobj', syntax: 'float 0.5',
  meaning: 'Stores a float. A bang sends it again.', args: 'Start value.',
  inputs: [p('value / bang'), p('store')], outputs: [p('float')],
  msg: { in: 'bang', out: '0.5' },
  js: 'function bang() { outlet(0, stored); }',
  related: ['flonum', 'button'] });
E({ id: 'int', name: 'Integer store', key: 'N', cat: 'Numbers', maxclass: 'newobj', syntax: 'int 60',
  meaning: 'Stores a whole number. A bang sends it again.', args: 'Start value.',
  inputs: [p('value / bang'), p('store')], outputs: [p('integer')],
  msg: { in: 'bang', out: '60' },
  js: 'function bang() { outlet(0, stored | 0); }',
  related: ['number', 'random'] });
E({ id: '*', name: 'Multiply', key: 'N', cat: 'Numbers', maxclass: 'newobj', syntax: '* 0.5',
  meaning: 'Multiplies. Left is hot, right is stored.', args: 'Right operand. Use a decimal for float maths.',
  inputs: [p('left (hot)'), p('right (cold)')], outputs: [p('number')],
  msg: { in: '0.8', out: '0.4' },
  js: 'outlet(0, v * 0.5);',
  related: ['expr', '*~'] });
E({ id: '+', name: 'Add', key: 'N', cat: 'Numbers', maxclass: 'newobj', syntax: '+ 60',
  meaning: 'Adds an offset.', args: 'Right operand.',
  inputs: [p('left (hot)'), p('right (cold)')], outputs: [p('number')],
  msg: { in: '3', out: '63' },
  js: 'outlet(0, v + 60);',
  related: ['random', 'int'] });
E({ id: 'expr', name: 'Expression', key: 'N', cat: 'Numbers', maxclass: 'newobj', syntax: 'expr pow($f1, 2.)',
  meaning: 'Evaluates a maths expression. $f1 is the first inlet as a float.', args: 'The expression.',
  inputs: [p('float')], outputs: [p('float')],
  msg: { in: '0.5', out: '0.25' },
  js: 'outlet(0, Math.pow(v, 2));',
  related: ['scale', 'v8'] });

// --- Logic -----------------------------------------------------------------
E({ id: 'trigger', name: 'Order messages', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 't b f',
  meaning: 'Sends to its outlets right to left, so order is explicit.', args: 'Outlet types: b bang, f float, i int, l list.',
  inputs: [p('anything')], outputs: [p('bang (second)'), p('float (first)')],
  msg: { in: '0.75', out: '0.75 then bang' },
  js: 'outlet(1, v); outlet(0, "bang");  // JS order is the order you write',
  related: ['pack', 'float'] });
E({ id: 'select', name: 'Match values', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'sel 0 1',
  meaning: 'Bangs the outlet that matches. No match goes out the right.', args: 'Values to match.',
  inputs: [p('value'), p('match')], outputs: [p('bang 0'), p('bang 1'), p('unmatched')],
  msg: { in: '1', out: 'bang (outlet 2)' },
  js: 'const i = [0, 1].indexOf(v); i < 0 ? outlet(2, v) : outlet(i, "bang");',
  related: ['toggle', 'button'] });
E({ id: 'gate', name: 'Route or block', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'gate 1',
  meaning: 'Left picks the outlet (0 closes it). Right is the data.', args: 'Number of outlets.',
  inputs: [p('open / close'), p('data')], outputs: [p('message')],
  msg: { in: '1, then 0.5', out: '0.5' },
  js: 'if (inlet === 1 && open) outlet(open - 1, v);',
  related: ['toggle'] });
E({ id: 'metro', name: 'Repeating bang', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'metro 250',
  meaning: 'Bangs on a steady interval while on.', args: 'Interval in ms.',
  inputs: [p('on / off'), p('interval')], outputs: [p('bang')],
  msg: { in: '1', out: 'bang every 250 ms' },
  js: 'const t = new Task(() => outlet(0, "bang")); t.interval = 250; t.repeat();',
  related: ['toggle', 'random'] });
E({ id: 'random', name: 'Random integer', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'random 12',
  meaning: 'A bang gives a whole number from 0 up to, not including, the limit.', args: 'Upper limit.',
  inputs: [p('bang'), p('range')], outputs: [p('integer')],
  msg: { in: 'bang', out: '0 to 11' },
  js: 'outlet(0, Math.floor(Math.random() * 12));',
  related: ['metro', '+'] });

// --- Smoothing -------------------------------------------------------------
E({ id: 'line', name: 'Number ramp', key: 'N', cat: 'Smoothing', maxclass: 'newobj', syntax: 'line 0.',
  meaning: 'Sends a stream of numbers that glide to a target.', args: 'Start value, optional grain in ms.',
  inputs: [p('target / list'), p('time'), p('grain')], outputs: [p('number'), p('done')],
  msg: { in: '1. 500', out: '0. 0.1 0.2 … 1.' },
  js: '// use a Task stepping toward the target every grain ms',
  related: ['pack', 'flonum'] });
E({ id: 'line~', name: 'Signal ramp', key: 'N', cat: 'Smoothing', maxclass: 'newobj', syntax: 'line~',
  meaning: 'Glides a signal smoothly to a target, sample by sample.', args: 'Optional start value.',
  inputs: [p('target / list'), p('time')], outputs: [p('ramp', 'signal'), p('done')],
  msg: { in: '1000. 50', out: 'signal (ramp over 50 ms)' },
  js: '// stays in MSP: v8 sends the list, line~ does the audio-rate ramp\noutlet(0, [target, 50]);',
  related: ['pack', 'lores~', '*~'] });

// --- Signal ----------------------------------------------------------------
E({ id: 'sig~', name: 'Number to signal', key: 'N', cat: 'Signal', maxclass: 'newobj', syntax: 'sig~ 0.5',
  meaning: 'Turns a number into a steady signal.', args: 'Start value.',
  inputs: [p('number')], outputs: [p('signal', 'signal')],
  msg: { in: '0.75', out: 'signal 0.75' },
  js: '// stays in MSP: JS never runs at audio rate',
  related: ['*~', 'flonum'] });
E({ id: 'snapshot~', name: 'Signal to number', key: 'N', cat: 'Signal', maxclass: 'newobj', syntax: 'snapshot~ 50',
  meaning: 'Reports a signal as numbers at an interval.', args: 'Interval in ms.',
  inputs: [p('signal / bang', 'mixed'), p('interval')], outputs: [p('float')],
  msg: { in: 'signal', out: '0.4213 every 50 ms' },
  js: '// stays in MSP; its output can feed v8 as floats',
  related: ['flonum', 'print'] });
E({ id: '*~', name: 'Signal multiply', key: 'N', cat: 'Signal', maxclass: 'newobj', syntax: '*~ 0.5',
  meaning: 'Multiplies audio by a gain.', args: 'Start gain.',
  inputs: [p('audio', 'signal'), p('gain', 'mixed')], outputs: [p('audio', 'signal')],
  msg: { in: 'signal + 0.5', out: 'signal (−6 dB)' },
  js: '// stays in MSP (or gen~: out1 = in1 * in2;)',
  related: ['line~', 'plugin~'] });
E({ id: 'lores~', name: 'Resonant low-pass', key: 'N', cat: 'Signal', maxclass: 'newobj', syntax: 'lores~ 1000. 0.2',
  meaning: 'Stock low-pass filter. Resonance is 0 to 1, not Q.', args: 'Cutoff Hz, resonance. Keep resonance under 0.8 here.',
  inputs: [p('audio', 'signal'), p('cutoff Hz', 'mixed'), p('resonance', 'mixed')], outputs: [p('filtered', 'signal')],
  msg: { in: 'signal, 1000., 0.2', out: 'signal' },
  js: '// stays in MSP',
  related: ['line~', 'plugin~', '*~'] });

// --- Ableton ---------------------------------------------------------------
E({ id: 'plugin~', name: 'Audio in from Live', key: 'N', cat: 'Ableton', maxclass: 'newobj', syntax: 'plugin~',
  meaning: 'Brings the track audio into a Max for Live audio effect.', args: 'Stereo by default.',
  inputs: [], outputs: [p('left', 'signal'), p('right', 'signal')],
  msg: { in: '-', out: 'signal, signal' },
  js: '// device I/O stays native',
  related: ['lores~', 'plugout~'] });
E({ id: 'plugout~', name: 'Audio out to Live', key: 'N', cat: 'Ableton', maxclass: 'newobj', syntax: 'plugout~',
  meaning: 'Sends audio back to the track.', args: 'Stereo by default.',
  inputs: [p('left', 'signal'), p('right', 'signal')], outputs: [],
  msg: { in: 'signal, signal', out: '-' },
  js: '// device I/O stays native',
  related: ['plugin~', '*~'] });
E({ id: 'live.dial', name: 'Live dial', key: 'N', cat: 'Ableton', maxclass: 'live.dial', syntax: 'live.dial',
  meaning: 'A dial Live can automate and map.', args: 'Inspector: range, unit, type, start value.',
  inputs: [p('value')], outputs: [p('value'), p('normalised')],
  msg: { in: '0.5', out: '1000. and 0.5' },
  js: '// v8 can read it via parameter listeners; the dial itself stays a box',
  related: ['pack', 'scale'] });
E({ id: 'live.remote~', name: 'Drive a Live parameter', key: 'N', cat: 'Ableton', maxclass: 'newobj', syntax: 'live.remote~',
  meaning: 'Takes over a mapped parameter. Can override its automation.', args: 'Send it an id. Check normalised mode in installed help.',
  inputs: [p('control', 'mixed'), p('id')], outputs: [],
  msg: { in: 'id 42, then 0.5', out: '-' },
  js: 'outlet(1, "id", paramId);  // v8 finds the id via LiveAPI, the box drives it',
  related: ['line~', 'v8'] });

// --- Debug -----------------------------------------------------------------
E({ id: 'print', name: 'Print to console', key: 'N', cat: 'Debug', maxclass: 'newobj', syntax: 'print FIELD',
  meaning: 'Writes every message to the Max console.', args: 'Optional label.',
  inputs: [p('anything')], outputs: [],
  msg: { in: '0.5 100', out: 'FIELD: 0.5 100' },
  js: 'post("FIELD:", v, "\\n");',
  related: ['pack', 'flonum'] });
E({ id: 'udpsend', name: 'Send OSC', key: 'N', cat: 'Network', maxclass: 'newobj', syntax: 'udpsend 127.0.0.1 7401',
  meaning: 'Sends messages as OSC over UDP. Messages starting with / become OSC addresses.', args: 'Host, port.',
  inputs: [p('anything')], outputs: [],
  msg: { in: '/xy 0.5 0.25', out: 'UDP packet' },
  js: '// v8 has no sockets; send to udpsend',
  related: ['udpreceive', 'prepend'] });
E({ id: 'udpreceive', name: 'Receive OSC', key: 'N', cat: 'Network', maxclass: 'newobj', syntax: 'udpreceive 7400',
  meaning: 'Listens on a UDP port and turns OSC into Max messages.', args: 'Port.',
  inputs: [p('port')], outputs: [p('message')],
  msg: { in: 'UDP packet', out: '/xy 0.5 0.25' },
  js: '// v8 has no sockets; feed v8 from udpreceive',
  related: ['udpsend', 'route'] });
E({ id: 'route', name: 'Route by first word', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'route /xy /msg',
  meaning: 'Sends a message out the outlet matching its first word, minus that word.', args: 'Words to match.',
  inputs: [p('anything'), p('words')], outputs: [p('match 1'), p('match 2'), p('unmatched')],
  msg: { in: '/xy 0.5 0.25', out: '0.5 0.25 (outlet 1)' },
  js: 'function anything() { if (messagename === "/xy") outlet(0, arrayfromargs(arguments)); }',
  related: ['udpreceive', 'select'] });
E({ id: 'prepend', name: 'Add a first word', key: 'N', cat: 'Lists', maxclass: 'newobj', syntax: 'prepend xy',
  meaning: 'Puts a word in front of every message.', args: 'The word.',
  inputs: [p('anything'), p('word')], outputs: [p('message')],
  msg: { in: '0.5 0.25', out: 'xy 0.5 0.25' },
  js: 'outlet(0, ["xy"].concat(args));',
  related: ['route', 'v8'] });

// --- Scripts ---------------------------------------------------------------
E({ id: 'v8', name: 'JavaScript', key: 'N', cat: 'Scripts', maxclass: 'newobj', syntax: 'v8 xy_spike.js',
  meaning: 'Runs a JavaScript file. Message names call functions of the same name.', args: 'Script file. The script declares inlets and outlets.',
  inputs: [p('message')], outputs: [p('message'), p('message')],
  msg: { in: 'xy 0.5 0.25', out: '0.5 and 0.25' },
  js: 'inlets = 1; outlets = 2;\nfunction xy(x, y) { outlet(1, y); outlet(0, x); }',
  related: ['pak', 'v8ui', 'prepend'] });
E({ id: 'v8ui', name: 'JavaScript UI', key: 'N', cat: 'Scripts', maxclass: 'v8ui', syntax: 'v8ui field_ui.js',
  meaning: 'Draws a custom control with mgraphics and gets mouse events.', args: 'Script file.',
  inputs: [p('message')], outputs: [p('message')],
  msg: { in: 'set 0.5 0.5', out: 'xy 0.5 0.5' },
  js: 'function ondrag(x, y) { outlet(0, "xy", x / box.rect[2], 1 - y / box.rect[3]); }',
  related: ['v8'] });
E({ id: 'gen~', name: 'Custom DSP', key: 'N', cat: 'Scripts', maxclass: 'newobj', syntax: 'gen~',
  meaning: 'Compiled audio processing written in GenExpr or a gen patch.', args: 'Ports come from the gen patch.',
  inputs: [p('audio', 'signal')], outputs: [p('audio', 'signal')],
  msg: { in: 'signal', out: 'signal' },
  js: '// GenExpr, not JS: out1 = in1 * 0.5;',
  related: ['*~'] });

export const lib = Object.fromEntries(entries.map((e) => [e.id, e]));

// Concept nodes: user ideas with no Max object yet.
export const idea = (n) => ({ id: 'idea', name: 'Idea', key: '?', cat: 'Idea', maxclass: 'comment', syntax: n.syntax,
  meaning: n.desc || 'Your idea. No Max object chosen yet.', args: '-', inputs: [p('idea', 'concept')], outputs: [p('idea', 'concept')],
  msg: { in: '-', out: '-' }, js: '// to decide', related: [] });
export const entryOf = (n) => lib[n.ref] || idea(n);

// Recipes: [ref, x, y, name?, syntax?] and links [from, outlet, to, inlet] (zero-based).
export const recipes = [
  { name: 'LP-01 stereo low-pass', desc: 'Two dials with their own ramps, two stock filters and a stereo trim. Set ranges in the dial Inspector. The trim is not a limiter.',
    items: [['live.dial', 30, 25, 'Frequency dial'], ['live.dial', 250, 25, 'Resonance dial'], ['pack', 30, 145, 'Frequency target', 'pack 1000. 50'], ['pack', 250, 145, 'Resonance target', 'pack 0.2 50'], ['line~', 30, 265, 'Frequency glide', 'line~ 1000.'], ['line~', 250, 265, 'Resonance glide', 'line~ 0.2'], ['plugin~', 470, 145], ['lores~', 470, 390, 'Left filter'], ['lores~', 690, 390, 'Right filter'], ['*~', 470, 510, 'Left trim'], ['*~', 690, 510, 'Right trim'], ['plugout~', 580, 630]],
    links: [[0, 0, 2, 0], [1, 0, 3, 0], [2, 0, 4, 0], [3, 0, 5, 0], [4, 0, 7, 1], [4, 0, 8, 1], [5, 0, 7, 2], [5, 0, 8, 2], [6, 0, 7, 0], [6, 1, 8, 0], [7, 0, 9, 0], [8, 0, 10, 0], [9, 0, 11, 0], [10, 0, 11, 1]] },
  { name: 'XY from the Lab', desc: 'OSC from the Lab pad arrives on port 7400, goes through the v8 adapter and is echoed back on 7401. Put src/max on the Max search path for xy_spike.js.',
    items: [['udpreceive', 30, 25], ['route', 30, 125, 'Pick /xy', 'route /xy'], ['prepend', 30, 225, 'Name it xy', 'prepend xy'], ['v8', 30, 325, 'XY adapter', 'v8 xy_spike.js'], ['flonum', 30, 445, 'X'], ['flonum', 250, 445, 'Y'], ['pak', 30, 555, 'Pair'], ['prepend', 30, 655, 'Address', 'prepend /xy/out'], ['udpsend', 30, 755], ['print', 290, 225, 'Console', 'print LAB']],
    links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 4, 0], [3, 1, 5, 0], [4, 0, 6, 0], [5, 0, 6, 1], [6, 0, 7, 0], [7, 0, 8, 0], [1, 1, 9, 0]] },
  { name: 'Normalise MIDI', desc: 'Turn a 0 to 127 slider into 0 to 1.',
    items: [['slider', 40, 30], ['scale', 40, 155], ['flonum', 40, 280]], links: [[0, 0, 1, 0], [1, 0, 2, 0]] },
  { name: 'Smooth a value', desc: 'Target and stored time go to a signal ramp. The right inlet changes time without sending.',
    items: [['flonum', 30, 30, 'Target'], ['flonum', 250, 30, 'Time ms'], ['pack', 110, 155, 'Target and time', 'pack 0. 50.'], ['line~', 110, 280]],
    links: [[0, 0, 2, 0], [1, 0, 2, 1], [2, 0, 3, 0]] },
  { name: 'XY pair', desc: 'Either number updates the whole pair.',
    items: [['flonum', 30, 30, 'X'], ['flonum', 250, 30, 'Y'], ['pak', 130, 155], ['print', 130, 280]],
    links: [[0, 0, 2, 0], [1, 0, 2, 1], [2, 0, 3, 0]] },
  { name: 'Random notes', desc: 'Note numbers 60 to 71. Not in a scale and not sent as MIDI.',
    items: [['button', 40, 25], ['random', 40, 140], ['+', 40, 255], ['number', 40, 370]], links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0]] },
  { name: 'Repeating trigger', desc: 'A toggle starts and stops a steady bang.',
    items: [['toggle', 40, 30], ['metro', 40, 155], ['button', 40, 280]], links: [[0, 0, 1, 0], [1, 0, 2, 0]] },
  { name: 'Curve a value', desc: 'Square a 0 to 1 value for a gentle start.',
    items: [['flonum', 40, 30], ['expr', 40, 155], ['flonum', 40, 280]], links: [[0, 0, 1, 0], [1, 0, 2, 0]] },
  { name: 'Smooth audio gain', desc: 'A signal ramp drives the gain. Audio travels separately.',
    items: [['flonum', 30, 30], ['pack', 30, 150, 'Gain and time', 'pack 0. 50'], ['line~', 30, 270], ['plugin~', 270, 150], ['*~', 270, 390, 'Gain stage', '*~'], ['plugout~', 270, 510]],
    links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 4, 1], [3, 0, 4, 0], [4, 0, 5, 0]] },
];

// Turn a recipe into Lab state nodes/edges (used by the Lab and by tests).
export function recipeState(r, start = 1) {
  let next = start;
  const nodes = r.items.map(([ref, x, y, name, syntax]) => ({ id: next++, ref, x, y, name: name || lib[ref].name, syntax: syntax ?? lib[ref].syntax, desc: '', on: true }));
  const edges = r.links.map(([a, o, b, i]) => ({ a: nodes[a].id, o, b: nodes[b].id, i, on: true }));
  return { nodes, edges, next, title: r.name, desc: r.desc };
}

export function validState(s) {
  return !!s && Array.isArray(s.nodes) && Array.isArray(s.edges) && Array.isArray(s.notes) && Array.isArray(s.collection) && Number.isInteger(s.next)
    && s.nodes.every((n) => n && typeof n.id === 'number' && typeof n.name === 'string' && typeof n.syntax === 'string' && Number.isFinite(n.x) && Number.isFinite(n.y) && (n.ref === 'idea' || lib[n.ref]))
    && new Set(s.nodes.map((n) => n.id)).size === s.nodes.length
    && s.edges.every((e) => s.nodes.some((n) => n.id === e.a) && s.nodes.some((n) => n.id === e.b) && Number.isInteger(e.o) && Number.isInteger(e.i))
    && s.notes.every((n) => typeof n.text === 'string' && typeof n.kind === 'string')
    && s.collection.every((n) => typeof n.text === 'string' && typeof n.title === 'string');
}
