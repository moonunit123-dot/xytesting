// Builds the phone companion as ONE html file (for a Claude artifact): the Lab's own library, rules and
// patch modules are inlined unchanged, so the companion's exports match the full Lab byte for byte.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const read = (p) => readFileSync(new URL(p, here), 'utf8');
// Turn an ES module into a block that exposes its exports as globals of the page script.
function inline(src, name) {
  const names = [...src.matchAll(/^export\s+(?:const|function)\s+([\w$]+)/gm)].map((m) => m[1]);
  const body = src.replace(/^import .*$/gm, '').replace(/^export\s+/gm, '');
  return `// ---- ${name} (inlined from tools/lab) ----\nconst { ${names.join(', ')} } = (() => {\n${body}\nreturn { ${names.join(', ')} };\n})();\n`;
}
const mods = inline(read('lab/library.mjs'), 'library.mjs') + inline(read('lab/rules.mjs'), 'rules.mjs') + inline(read('lab/patch.mjs'), 'patch.mjs');
const page = read('companion/index.html')
  .replace('/*CSS*/', () => read('companion/companion.css'))
  .replace('/*MODULES*/', () => mods)
  .replace('/*APP*/', () => read('companion/companion.js') + '\n' + read('companion/audio.js') + '\n' + read('companion/math.js') + '\n' + read('companion/console.js') + '\n' + read('companion/practice.js'));
mkdirSync(new URL('../dist/', here), { recursive: true });
writeFileSync(new URL('../dist/field-companion.html', here), page);
console.log('dist/field-companion.html', (page.length / 1024).toFixed(1) + ' KB');
