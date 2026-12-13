#!/usr/bin/env node
// Build a .maxpat from Lab state and check it.
//   node tools/gen-maxpat.mjs [state.json] [--out patches/generated/name.maxpat] [--recipe N] [--force]
// Exit code 1 if the check finds errors (the file is not written unless --force).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recipes, recipeState } from './lab/library.mjs';
import { toMaxpat, checkPatch } from './lab/patch.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const slug = (t) => (t || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled';

export function build(state, out, force = false) {
  const maxpat = toMaxpat(state);
  const check = checkPatch(state, maxpat);
  const file = out || join(ROOT, 'patches/generated', slug(state.title) + '.maxpat');
  if (check.ok || force) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(maxpat, null, '\t') + '\n');
  }
  return { file, written: check.ok || force, ...check };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (k) => { const i = args.indexOf(k); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const force = args.includes('--force') && !!args.splice(args.indexOf('--force'), 1);
  const out = flag('--out'), recipe = flag('--recipe');
  let state;
  if (recipe !== undefined) state = { ...recipeState(recipes[+recipe]), notes: [], collection: [] };
  else state = JSON.parse(readFileSync(resolve(args[0] || join(ROOT, 'sessions/lab-state.json')), 'utf8'));
  const r = build(state, out && resolve(out), force);
  for (const e of r.errors) console.error('error   ' + e);
  for (const w of r.warnings) console.warn('warning ' + w);
  for (const w of r.notes) console.log('note    ' + w);
  console.log(r.written ? 'wrote   ' + r.file : 'not written (fix errors or pass --force)');
  process.exit(r.ok ? 0 : 1);
}
