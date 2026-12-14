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
  js: 'state = state ? 0 : 1;\noutlet(0, state);',
  related: ['metro', 'gate'] });
E({ id: 'slider', name: 'Slider', key: 'S', cat: 'Boxes', maxclass: 'slider', syntax: 'slider',
  meaning: 'Drag to send a number, 0 to 127 by default.', args: 'Inspector: size, minimum, float output.',
  inputs: [p('value')], outputs: [p('value')],
  msg: { in: '64', out: '64' },
  js: 'outlet(0, Math.round(pos * 127));',
  related: ['scale', 'zmap'] });
E({ id: 'pictslider', name: 'XY pad', key: 'N', cat: 'Boxes', maxclass: 'pictslider', syntax: 'pictslider',
  meaning: "Max's stock XY control. Drag the knob: left outlet sends x, right sends y, 0 to 127 each.", args: 'Inspector: horizontal and vertical range, knob and background pictures.',
  inputs: [p('x'), p('y')], outputs: [p('x'), p('y')],
  msg: { in: 'drag', out: '64 and 32' },
  js: 'outlet(1, Math.round((1 - py) * 127));\noutlet(0, Math.round(px * 127));',
  related: ['pack', 'scale', 'slider'] });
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
  js: 'function msg_float(v) {\n  if (inlet === 0) {  // hot\n    a = v;\n    outlet(0, [a, b]);\n  } else {\n    b = v;  // cold: store only\n  }\n}',
  related: ['pak', 'unpack', 'line~'] });
E({ id: 'pak', name: 'Pack on any change', key: 'N', cat: 'Lists', maxclass: 'newobj', syntax: 'pak 0. 0.',
  meaning: 'Any inlet sends the whole list.', args: 'Start value and type per inlet.',
  inputs: [p('X (hot)'), p('Y (hot)')], outputs: [p('list')],
  msg: { in: '0.5 (right)', out: '0. 0.5' },
  js: 'function msg_float(v) {\n  vals[inlet] = v;  // all hot\n  outlet(0, vals);\n}',
  related: ['pack', 'unpack', 'v8'] });
E({ id: 'unpack', name: 'Split list', key: 'N', cat: 'Lists', maxclass: 'newobj', syntax: 'unpack f f',
  meaning: 'Splits a list into one outlet per item, right to left.', args: 'One type per item: f float, i int, s symbol.',
  inputs: [p('list')], outputs: [p('first'), p('second')],
  msg: { in: '0.35 0.8', out: '0.8 then 0.35' },
  js: 'function list(a, b) {\n  outlet(1, b);   // right first,\n  outlet(0, a);   // like Max\n}',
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
  js: '// JS runs in the order you write it\noutlet(1, v);\noutlet(0, "bang");',
  related: ['pack', 'float'] });
E({ id: 'select', name: 'Match values', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'sel 0 1',
  meaning: 'Bangs the outlet that matches. No match goes out the right.', args: 'Values to match.',
  inputs: [p('value'), p('match')], outputs: [p('bang 0'), p('bang 1'), p('unmatched')],
  msg: { in: '1', out: 'bang (outlet 2)' },
  js: 'const i = [0, 1].indexOf(v);\nif (i < 0) outlet(2, v);      // no match\nelse outlet(i, "bang");',
  related: ['toggle', 'button'] });
E({ id: 'gate', name: 'Route or block', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'gate 1',
  meaning: 'Left picks the outlet (0 closes it). Right is the data.', args: 'Number of outlets.',
  inputs: [p('open / close'), p('data')], outputs: [p('message')],
  msg: { in: '1, then 0.5', out: '0.5' },
  js: '// open = 0 (closed) or outlet number\nif (inlet === 1 && open) outlet(open - 1, v);',
  related: ['toggle'] });
E({ id: 'metro', name: 'Repeating bang', key: 'N', cat: 'Logic', maxclass: 'newobj', syntax: 'metro 250',
  meaning: 'Bangs on a steady interval while on.', args: 'Interval in ms.',
  inputs: [p('on / off'), p('interval')], outputs: [p('bang')],
  msg: { in: '1', out: 'bang every 250 ms' },
  js: 'const t = new Task(() => outlet(0, "bang"));\nt.interval = 250;   // ms\nt.repeat();',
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
  js: '// stays in MSP. v8 sends the list,\n// line~ does the audio-rate ramp\noutlet(0, [target, 50]);',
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
  js: '// the dial stays a box;\n// v8 can listen to its parameter',
  related: ['pack', 'scale'] });
E({ id: 'live.remote~', name: 'Drive a Live parameter', key: 'N', cat: 'Ableton', maxclass: 'newobj', syntax: 'live.remote~',
  meaning: 'Takes over a mapped parameter. Can override its automation.', args: 'Send it an id. Check normalised mode in installed help.',
  inputs: [p('control', 'mixed'), p('id')], outputs: [],
  msg: { in: 'id 42, then 0.5', out: '-' },
  js: '// v8 finds the id with LiveAPI,\n// the box does the driving\noutlet(1, "id", paramId);',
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
  js: 'function anything() {\n  if (messagename === "/xy")\n    outlet(0, arrayfromargs(arguments));\n}',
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
  js: 'inlets = 1;\noutlets = 2;\nfunction xy(x, y) {\n  outlet(1, y);\n  outlet(0, x);\n}',
  related: ['pak', 'v8ui', 'prepend'] });
E({ id: 'v8ui', name: 'JavaScript UI', key: 'N', cat: 'Scripts', maxclass: 'v8ui', syntax: 'v8ui field_ui.js',
  meaning: 'Draws a custom control with mgraphics and gets mouse events.', args: 'Script file.',
  inputs: [p('message')], outputs: [p('message')],
  msg: { in: 'set 0.5 0.5', out: 'xy 0.5 0.5' },
  js: 'function ondrag(x, y) {\n  const w = box.rect[2], h = box.rect[3];\n  outlet(0, "xy", x / w, 1 - y / h);\n}',
  related: ['v8'] });
E({ id: 'gen~', name: 'Custom DSP', key: 'N', cat: 'Scripts', maxclass: 'newobj', syntax: 'gen~',
  meaning: 'Compiled audio processing written in GenExpr or a gen patch.', args: 'Ports come from the gen patch.',
  inputs: [p('audio', 'signal')], outputs: [p('audio', 'signal')],
  msg: { in: 'signal', out: 'signal' },
  js: '// GenExpr, not JS: out1 = in1 * 0.5;',
  related: ['*~'] });


// --- Sound sources and viewers (used by the devices below) ------------------
E({ id: 'cycle~', name: 'Sine oscillator', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'cycle~ 220.',
  meaning: 'A sine wave at the frequency you give it. Slow it right down and it is an LFO.', args: 'cycle~ <Hz>',
  inputs: [p('frequency Hz', 'mixed'), p('phase 0 to 1', 'mixed')], outputs: [p('sine', 'signal')],
  msg: { in: '220.', out: 'signal~' }, js: '// audio: stays a Max object (or write it in gen~)', related: ['phasor~', 'scope~'] });
E({ id: 'phasor~', name: 'Ramp oscillator', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'phasor~ 1.',
  meaning: 'A rising ramp from 0 to 1, over and over. The heartbeat of many LFOs and sequencers.', args: 'phasor~ <Hz>',
  inputs: [p('frequency Hz', 'mixed'), p('phase 0 to 1', 'mixed')], outputs: [p('ramp 0 to 1', 'signal')],
  msg: { in: '1.', out: 'signal~' }, js: '// audio: stays a Max object', related: ['cycle~'] });
E({ id: 'saw~', name: 'Saw oscillator', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'saw~ 220.',
  meaning: 'A bright sawtooth wave without aliasing.', args: 'saw~ <Hz>',
  inputs: [p('frequency Hz', 'mixed')], outputs: [p('saw', 'signal')],
  msg: { in: '220.', out: 'signal~' }, js: '// audio: stays a Max object', related: ['rect~', 'tri~'] });
E({ id: 'rect~', name: 'Square oscillator', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'rect~ 220.',
  meaning: 'A square (pulse) wave. The right inlet sets the pulse width.', args: 'rect~ <Hz> <width 0 to 1>',
  inputs: [p('frequency Hz', 'mixed'), p('pulse width', 'mixed')], outputs: [p('square', 'signal')],
  msg: { in: '220.', out: 'signal~' }, js: '// audio: stays a Max object', related: ['saw~', 'tri~'] });
E({ id: 'tri~', name: 'Triangle oscillator', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'tri~ 220.',
  meaning: 'A soft triangle wave.', args: 'tri~ <Hz>',
  inputs: [p('frequency Hz', 'mixed'), p('slope', 'mixed')], outputs: [p('triangle', 'signal')],
  msg: { in: '220.', out: 'signal~' }, js: '// audio: stays a Max object', related: ['saw~', 'rect~'] });
E({ id: 'selector~', name: 'Pick one signal', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'selector~ 4 1',
  meaning: 'Passes one of its signal inputs. 0 is silence; 1 is the first input.', args: 'selector~ <inputs> <starting choice>',
  inputs: [p('choice'), p('input 1', 'signal'), p('input 2', 'signal')], outputs: [p('chosen', 'signal')],
  msg: { in: '2', out: 'signal~' }, js: '// audio: stays a Max object', related: ['gate'] });
E({ id: 'scope~', name: 'Wave viewer', key: 'N', cat: 'Sources', maxclass: 'scope~', syntax: 'scope~',
  meaning: 'Draws the signal coming in, like an oscilloscope.', args: 'Inspector: buffer size, range.',
  inputs: [p('signal', 'signal'), p('y signal', 'signal')], outputs: [],
  msg: { in: 'signal~', out: '-' }, js: '// display only', related: ['cycle~'] });
E({ id: 'adsr~', name: 'Envelope', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'adsr~ 10 200 0.6 400',
  meaning: 'Attack, decay, sustain, release. A number above 0 starts it (its size sets the peak); 0 lets it go.', args: 'adsr~ <attack ms> <decay ms> <sustain 0 to 1> <release ms>',
  inputs: [p('velocity: start / 0 releases', 'mixed'), p('attack ms (cold)'), p('decay ms (cold)'), p('sustain (cold)'), p('release ms (cold)')], outputs: [p('envelope', 'signal')],
  msg: { in: '0.8 and 0', out: 'signal~' }, js: '// audio: stays a Max object', related: ['*~'] });
E({ id: 'noise~', name: 'White noise', key: 'N', cat: 'Sources', maxclass: 'newobj', syntax: 'noise~',
  meaning: 'Random values every sample: a hiss with every frequency at once.', args: 'None.',
  inputs: [p('ignored', 'mixed')], outputs: [p('noise', 'signal')],
  msg: { in: '-', out: 'signal~' }, js: '// audio: stays a Max object', related: ['lores~', '*~'] });
E({ id: '+~', name: 'Signal add / mix', key: 'N', cat: 'Signal', maxclass: 'newobj', syntax: '+~',
  meaning: 'Adds two signals together: the simplest mixer. A number adds a fixed offset.', args: 'Offset to add.',
  inputs: [p('signal', 'signal'), p('signal or offset', 'mixed')], outputs: [p('sum', 'signal')],
  msg: { in: 'signal + signal', out: 'signal' }, js: '// stays in MSP', related: ['*~'] });
E({ id: 'ezdac~', name: 'Speaker button', key: 'N', cat: 'Signal', maxclass: 'ezdac~', syntax: 'ezdac~',
  meaning: 'Sends audio to your speakers. Click it to switch sound on and off.', args: 'None.',
  inputs: [p('left', 'signal'), p('right', 'signal')], outputs: [],
  msg: { in: 'signal, signal', out: '-' }, js: '// device I/O stays native', related: ['dac~', '*~'] });
E({ id: 'dac~', name: 'Audio out', key: 'N', cat: 'Signal', maxclass: 'newobj', syntax: 'dac~',
  meaning: 'Sends audio to your speakers. start and stop switch sound on and off.', args: 'Output channels, default 1 2.',
  inputs: [p('left, start / stop', 'signal'), p('right', 'signal')], outputs: [],
  msg: { in: 'start', out: '-' }, js: '// device I/O stays native', related: ['ezdac~', '*~'] });
E({ id: 'jsui', name: 'JavaScript UI (classic)', key: 'N', cat: 'Scripts', maxclass: 'jsui', syntax: 'jsui field_ui.js',
  meaning: 'The older js engine version of v8ui: draws a custom control from a script.', args: 'Script file.',
  inputs: [p('message')], outputs: [p('message')],
  msg: { in: 'set 0.5', out: '0.5' }, js: 'mgraphics.init();\nfunction paint() {\n  mgraphics.rectangle(0, 0, box.rect[2] - box.rect[0], box.rect[3] - box.rect[1]);\n  mgraphics.stroke();\n}', related: ['v8ui'] });
// --- MIDI and sequencing ------------------------------------------------------
E({ id: 'counter', name: 'Counter', key: 'N', cat: 'MIDI', maxclass: 'newobj', syntax: 'counter 1 8',
  meaning: 'Counts up on each bang and wraps round. With two numbers they are the lowest and highest.', args: 'counter <min> <max>',
  inputs: [p('bang'), p('direction (cold)'), p('reset to (cold)'), p('max (cold)')], outputs: [p('count'), p('underflow'), p('carry'), p('carry count')],
  msg: { in: 'bang', out: '3' }, js: 'n = n >= max ? min : n + 1; outlet(0, n);', related: ['metro', 'multislider'] });
E({ id: 'multislider', name: 'Step sliders', key: 'N', cat: 'MIDI', maxclass: 'multislider', syntax: 'multislider',
  meaning: 'A row of sliders: here, one per step. "fetch 3" sends step 3 out of the right outlet.', args: 'Inspector: number of sliders, range.',
  inputs: [p('list / fetch')], outputs: [p('all steps'), p('fetched step')],
  msg: { in: 'fetch 3', out: '0.42 and 0.42' }, js: 'outlet(1, steps[n - 1]);', related: ['counter'] });
E({ id: 'makenote', name: 'Note with length', key: 'N', cat: 'MIDI', maxclass: 'newobj', syntax: 'makenote 100 120',
  meaning: 'Turns a pitch into a note-on, then a note-off after the length. Sends velocity first, then pitch.', args: 'makenote <velocity> <length ms>',
  inputs: [p('pitch'), p('velocity (cold)'), p('length ms (cold)')], outputs: [p('pitch'), p('velocity')],
  msg: { in: '60', out: '60 and 100' }, js: 'outlet(1, vel); outlet(0, pitch); // note-off later', related: ['midiformat'] });
E({ id: 'midiformat', name: 'Notes to MIDI bytes', key: 'N', cat: 'MIDI', maxclass: 'newobj', syntax: 'midiformat',
  meaning: 'Packs a "pitch velocity" list into raw MIDI for midiout.', args: '-',
  inputs: [p('note: pitch velocity'), p('poly pressure'), p('control change'), p('program'), p('aftertouch'), p('pitch bend'), p('channel (cold)')], outputs: [p('MIDI bytes')],
  msg: { in: '60 100', out: '144 60 100' }, js: 'outlet(0, [0x90, pitch, vel]);', related: ['midiout', 'midiparse'] });
E({ id: 'midiout', name: 'MIDI out to Live', key: 'N', cat: 'MIDI', maxclass: 'newobj', syntax: 'midiout',
  meaning: 'In a Max MIDI Effect or Instrument, sends MIDI on to the next device in Live.', args: '-',
  inputs: [p('MIDI bytes')], outputs: [],
  msg: { in: '144 60 100', out: '-' }, js: '// Max object', related: ['midiformat'] });
E({ id: 'midiin', name: 'MIDI in from Live', key: 'N', cat: 'MIDI', maxclass: 'newobj', syntax: 'midiin',
  meaning: 'MIDI arriving at the device from Live, one byte at a time.', args: '-',
  inputs: [], outputs: [p('MIDI bytes')],
  msg: { in: '-', out: '144 60 100' }, js: '// Max object', related: ['midiparse'] });
E({ id: 'midiparse', name: 'MIDI bytes to notes', key: 'N', cat: 'MIDI', maxclass: 'newobj', syntax: 'midiparse',
  meaning: 'Sorts raw MIDI into notes, controllers, bends and so on.', args: '-',
  inputs: [p('MIDI bytes')], outputs: [p('note: pitch velocity'), p('poly pressure'), p('control change'), p('program'), p('aftertouch'), p('pitch bend'), p('channel'), p('other')],
  msg: { in: '144 60 100', out: '60 100' }, js: 'if ((b0 & 0xF0) === 0x90) outlet(0, [b1, b2]);', related: ['midiin', 'unpack'] });
export const lib = Object.fromEntries(entries.map((e) => [e.id, e]));

// Default sizes of Max's UI objects [width, height], so the Lab draws them and Build places them alike.
export const UI_SIZE = { toggle: [24, 24], button: [24, 24], slider: [20, 100], pictslider: [100, 100], number: [50, 22], flonum: [56, 22], 'live.dial': [44, 48], v8ui: [64, 64], jsui: [64, 64], 'ezdac~': [36, 36], 'scope~': [130, 80], multislider: [120, 60] };

// Does this box send decimals? Used to warn when floats land in whole-number boxes.
export const sendsFloat = (n) => {
  if (['flonum', 'float', 'line', 'expr', 'live.dial', 'snapshot~'].includes(n.ref)) return true;
  if (['scale', 'zmap', 'clip', '*', '+', 'pack', 'pak'].includes(n.ref)) return /\d\.|\.\d/.test(n.syntax.split(/\s+/).slice(1).join(' '));
  return false;
};
export const takesInt = (n) => n.ref === 'number' || n.ref === 'int';

// Objects whose ports depend on their arguments, e.g. [unpack f f f] has three outlets.
const words = (t) => String(t || '').trim().split(/\s+/).slice(1);
const TYPE = { b: 'bang', f: 'float', i: 'int', l: 'list', s: 'symbol', a: 'anything' };
const vary = {
  pack: (a) => ({ inputs: (a.length ? a : ['0', '0']).map((v, i) => p(i ? 'item (cold)' : 'item (hot)')) }),
  pak: (a) => ({ inputs: (a.length ? a : ['0', '0']).map((v, i) => p('item (hot)')) }),
  unpack: (a) => ({ outputs: (a.length ? a : ['0', '0']).map(() => p('item')) }),
  trigger: (a) => ({ outputs: (a.length ? a : ['b', 'b']).map((v, i, all) => p(`${TYPE[v] || v} (${ordinal(all.length - i)})`)) }),
  select: (a) => ({ inputs: a.length > 1 ? [p('value')] : [p('value'), p('match')], outputs: [...(a.length ? a : ['0']).map((v) => p(`bang on ${v}`)), p('no match')] }),
  'selector~': (a) => ({ inputs: [p('choice'), ...Array.from({ length: Math.max(1, +a[0] || 1) }, (_, i) => p(`input ${i + 1}`, 'signal'))] }),
  route: (a) => ({ outputs: [...(a.length ? a : ['0']).map((v) => p(`${v}`)), p('no match')] }),
  gate: (a) => ({ outputs: Array.from({ length: Math.max(1, +a[0] || 1) }, (_, i) => p(`out ${i + 1}`)) }),
  expr: (a) => { const m = [...a.join(' ').matchAll(/\$[fis](\d+)/g)].map((x) => +x[1]); const n = Math.max(1, ...m); return { inputs: Array.from({ length: n }, (_, i) => p(`$${i + 1}${i ? ' (cold)' : ' (hot)'}`)) }; },
};
const ordinal = (n) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][n] || n + 'th';

// First word typed in a box -> library entry ("t" -> trigger, "sel" -> select).
export const alias = Object.fromEntries(entries.filter((e) => e.maxclass === 'newobj').map((e) => [e.syntax.split(/\s+/)[0], e.id]));
Object.assign(alias, { trigger: 'trigger', select: 'select', t: 'trigger', sel: 'select' });
// Hot inlets make a box send; cold ones only store. Signal inlets just flow.
export const inletKind = (port, i) => port.domain === 'signal' ? 'signal' : /\(hot\)/.test(port.label) ? 'hot' : /\(cold\)/.test(port.label) || i > 0 ? 'cold' : 'hot';
export const refFromText = (text) => alias[String(text).trim().split(/\s+/)[0]];

// Concept nodes: user ideas with no Max object yet.
export const idea = (n) => ({ id: 'idea', name: 'Idea', key: '?', cat: 'Idea', maxclass: 'comment', syntax: n.syntax,
  meaning: n.desc || 'Your idea. No Max object chosen yet.', args: '-', inputs: [p('idea', 'concept')], outputs: [p('idea', 'concept')],
  msg: { in: '-', out: '-' }, js: '// to decide', related: [] });
export const entryOf = (n) => { const e = lib[n.ref]; if (!e) return idea(n); return vary[e.id] ? { ...e, ...vary[e.id](words(n.syntax)) } : e; };

// Recipes: [ref, x, y, name?, syntax?] and links [from, outlet, to, inlet] (zero-based).
export const recipes = [
  { name: 'LP-01 stereo low-pass', desc: 'Two dials with their own ramps, two stock filters and a stereo trim. Set ranges in the dial Inspector. The trim is not a limiter.',
    items: [['live.dial', 30, 20, 'Frequency dial'], ['live.dial', 220, 20, 'Resonance dial'], ['pack', 30, 105, 'Frequency target', 'pack 1000. 50'], ['pack', 220, 105, 'Resonance target', 'pack 0.2 50'], ['line~', 30, 190, 'Frequency glide', 'line~ 1000.'], ['line~', 220, 190, 'Resonance glide', 'line~ 0.2'], ['plugin~', 430, 105, 'Audio in from Live'], ['lores~', 150, 300, 'Left filter'], ['lores~', 430, 300, 'Right filter'], ['*~', 150, 390, 'Left trim', '*~ 0.5'], ['*~', 430, 390, 'Right trim', '*~ 0.5'], ['plugout~', 290, 480, 'Audio out to Live']],
    links: [[0, 0, 2, 0], [1, 0, 3, 0], [2, 0, 4, 0], [3, 0, 5, 0], [4, 0, 7, 1], [4, 0, 8, 1], [5, 0, 7, 2], [5, 0, 8, 2], [6, 0, 7, 0], [6, 1, 8, 0], [7, 0, 9, 0], [8, 0, 10, 0], [9, 0, 11, 0], [10, 0, 11, 1]] },
  { name: 'XY from the Lab', desc: 'OSC from the Lab pad arrives on port 7400, goes through the v8 adapter and is echoed back on 7401. Put src/max on the Max search path for xy_spike.js.',
    items: [['udpreceive', 30, 25], ['route', 30, 125, 'Pick /xy', 'route /xy'], ['prepend', 30, 225, 'Name it xy', 'prepend xy'], ['v8', 30, 325, 'XY adapter', 'v8 xy_spike.js'], ['flonum', 30, 445, 'X'], ['flonum', 250, 445, 'Y'], ['pak', 30, 555, 'Pair'], ['prepend', 30, 655, 'Address', 'prepend /xy/out'], ['udpsend', 30, 755], ['print', 290, 225, 'Console', 'print LAB']],
    links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 4, 0], [3, 1, 5, 0], [4, 0, 6, 0], [5, 0, 6, 1], [6, 0, 7, 0], [7, 0, 8, 0], [1, 1, 9, 0]] },
  { name: 'Normalise MIDI', desc: 'Turn a 0 to 127 slider into 0 to 1.',
    items: [['slider', 40, 20], ['scale', 40, 170], ['flonum', 40, 250]], links: [[0, 0, 1, 0], [1, 0, 2, 0]] },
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


// Devices: small Max for Live building blocks. Same format as recipes; the companion can drop one
// in as a single device box or unpacked into this patch. `icon` picks the device box picture.
export const devices = [
  { id: 'filter', name: 'Filter', icon: 'filter', kind: 'Audio Effect', desc: 'Stereo low-pass with a cutoff dial and a short glide so it never clicks.',
    items: [['plugin~', 30, 20, 'Audio in'], ['live.dial', 250, 10, 'Cutoff'], ['scale', 250, 95, 'Cutoff in Hz', 'scale 0 127 100. 8000.'], ['pack', 250, 170, 'Hz and glide', 'pack 0. 20'], ['line~', 250, 245, 'Cutoff glide', 'line~ 1000.'], ['lores~', 30, 330, 'Left filter', 'lores~ 1000. 0.5'], ['lores~', 250, 330, 'Right filter', 'lores~ 1000. 0.5'], ['plugout~', 130, 420, 'Audio out']],
    links: [[0, 0, 5, 0], [0, 1, 6, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 4, 0], [4, 0, 5, 1], [4, 0, 6, 1], [5, 0, 7, 0], [6, 0, 7, 1]] },
  { id: 'seq', name: 'Step sequencer', icon: 'steps', kind: 'MIDI Effect', desc: 'Eight steps: a clock counts 1 to 8, each step\'s slider picks a note from 48 to 72.',
    items: [['toggle', 30, 10, 'Run'], ['metro', 30, 75, 'Step clock', 'metro 125'], ['counter', 30, 145, 'Step number', 'counter 1 8'], ['message', 30, 215, 'Read step', 'fetch $1'], ['multislider', 30, 285, 'Steps'], ['scale', 30, 395, 'Step to note', 'scale 0. 1. 48 72'], ['makenote', 30, 465, 'Note length', 'makenote 100 120'], ['pack', 30, 540, 'Pitch and velocity', 'pack 0 0'], ['midiformat', 30, 615], ['midiout', 30, 690]],
    links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 4, 0], [4, 1, 5, 0], [5, 0, 6, 0], [6, 1, 7, 1], [6, 0, 7, 0], [7, 0, 8, 0], [8, 0, 9, 0]] },
  { id: 'lfo', name: 'LFO', icon: 'sine', kind: 'Audio Effect', desc: 'A slow sine you can watch, with its value as a number. Wire the number on to whatever it should move.',
    items: [['live.dial', 30, 10, 'Rate'], ['scale', 30, 95, 'Rate in Hz', 'scale 0 127 0.05 10.'], ['cycle~', 30, 170, 'Slow sine', 'cycle~ 1.'], ['scope~', 30, 250, 'Watch it'], ['snapshot~', 250, 250, 'Read it', 'snapshot~ 50'], ['flonum', 250, 330, 'LFO value']],
    links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 0, 3, 0], [2, 0, 4, 0], [4, 0, 5, 0]] },
  { id: 'adsr', name: 'ADSR', icon: 'env', kind: 'Instrument', desc: 'Notes in from Live start an envelope that shapes a sine tone. Velocity sets the peak.',
    items: [['midiin', 30, 10], ['midiparse', 30, 85], ['unpack', 30, 160, 'Pitch and velocity', 'unpack 0 0'], ['scale', 170, 235, 'Velocity 0 to 1', 'scale 0 127 0. 1.'], ['adsr~', 170, 310, 'Envelope', 'adsr~ 10 200 0.6 400'], ['cycle~', 400, 310, 'Tone', 'cycle~ 220.'], ['*~', 300, 400, 'Shape the tone', '*~'], ['plugout~', 300, 480, 'Audio out'], ['scope~', 30, 400, 'See the envelope']],
    links: [[0, 0, 1, 0], [1, 0, 2, 0], [2, 1, 3, 0], [3, 0, 4, 0], [5, 0, 6, 0], [4, 0, 6, 1], [6, 0, 7, 0], [6, 0, 7, 1], [4, 0, 8, 0]] },
  { id: 'osc', name: 'Oscillator', icon: 'saw', kind: 'Instrument', desc: 'Four wave shapes; the number picks one (1 sine, 2 saw, 3 square, 4 triangle) and the viewer shows it.',
    items: [['number', 30, 10, 'Wave 1 to 4'], ['live.dial', 300, 10, 'Pitch'], ['scale', 300, 95, 'Pitch in Hz', 'scale 0 127 55. 880.'], ['cycle~', 30, 170, 'Sine', 'cycle~ 220.'], ['saw~', 140, 170, 'Saw', 'saw~ 220.'], ['rect~', 250, 170, 'Square', 'rect~ 220.'], ['tri~', 360, 170, 'Triangle', 'tri~ 220.'], ['selector~', 30, 250, 'Pick a wave', 'selector~ 4 1'], ['scope~', 30, 330, 'See the wave'], ['*~', 250, 330, 'Quieter', '*~ 0.2'], ['plugout~', 250, 410, 'Audio out']],
    links: [[0, 0, 7, 0], [1, 0, 2, 0], [2, 0, 3, 0], [2, 0, 4, 0], [2, 0, 5, 0], [2, 0, 6, 0], [3, 0, 7, 1], [4, 0, 7, 2], [5, 0, 7, 3], [6, 0, 7, 4], [7, 0, 8, 0], [7, 0, 9, 0], [9, 0, 10, 0], [9, 0, 10, 1]] },
  { id: 'utility', name: 'Utility', icon: 'fader', kind: 'Audio Effect', desc: 'Stereo gain with a smooth dial, like the first job of Live\'s Utility.',
    items: [['plugin~', 30, 20, 'Audio in'], ['live.dial', 250, 10, 'Gain'], ['scale', 250, 95, 'Gain 0 to 1', 'scale 0 127 0. 1.'], ['pack', 250, 170, 'Gain and glide', 'pack 0. 20'], ['line~', 250, 245, 'Gain glide'], ['*~', 30, 330, 'Left gain', '*~'], ['*~', 180, 330, 'Right gain', '*~'], ['plugout~', 100, 420, 'Audio out']],
    links: [[0, 0, 5, 0], [0, 1, 6, 0], [1, 0, 2, 0], [2, 0, 3, 0], [3, 0, 4, 0], [4, 0, 5, 1], [4, 0, 6, 1], [5, 0, 7, 0], [6, 0, 7, 1]] },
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
