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
