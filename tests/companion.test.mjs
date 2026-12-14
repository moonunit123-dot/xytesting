import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('companion builds into one page whose script parses and carries the Lab modules', () => {
  execFileSync(process.execPath, ['tools/build-companion.mjs']);
  const html = readFileSync('dist/field-companion.html', 'utf8');
  const js = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(js));
  for (const name of ['toMaxpat', 'rateCable', 'validState', 'recipes']) assert.match(js, new RegExp(`\\b${name}\\b`));
  assert.doesNotMatch(js, /^\s*(import|export)\s/m);
  assert.match(html, /<meta name="claude:search"/);
});

test('the desktop Lab is the same canvas plus the Lab panel, and the phone page has no Lab code', () => {
  execFileSync(process.execPath, ['tools/build-companion.mjs']);
  const lab = readFileSync('tools/lab/index.html', 'utf8'), phone = readFileSync('dist/field-companion.html', 'utf8');
  const js = lab.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(js));
  assert.match(js, /const IN_LAB = true;/); assert.match(phone, /const IN_LAB = false;/);
  for (const id of ['labMain', 'labAside', 'book', 'stage', 'math', 'console', 'labInspect', 'labBuild']) assert.match(lab, new RegExp(`id="${id}"`));
  assert.doesNotMatch(phone, /id="labAside"|function labInit/);
  assert.match(js, /traceInto/); assert.match(js, /\/api\/state/);
});
