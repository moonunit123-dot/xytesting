// FIELD pure control core (spec 02): no Max globals, no DOM, no timers. Tested in Node.
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

// Crossfade gains for a 0..1 position. Linear amplitudes, not dB.
export function balance(x, law = 'linear') {
  x = clamp(x);
  return law === 'equalPower' ? [Math.cos((x * Math.PI) / 2), Math.sin((x * Math.PI) / 2)] : [1 - x, x];
}

// One modulation route: base + depth * curved source * aux, clamped once.
export function route(source, base, depth, aux = 1, bipolar = false, exponent = 1) {
  const s = bipolar ? 2 * clamp(source) - 1 : clamp(source);
  const curved = Math.sign(s) * Math.pow(Math.abs(s), exponent);
  return clamp(base + depth * curved * clamp(aux));
}

// Adapter boundary: reject anything that is not a finite pair.
export const validXY = (x, y) => Number.isFinite(x) && Number.isFinite(y);
