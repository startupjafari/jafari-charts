// Adds explicit `.js` / `/index.js` extensions to relative imports in emitted
// declaration files (run after `tsc -p tsconfig.build.json`, from a package).
//
// The sources use extensionless relative imports (moduleResolution "bundler"),
// and tsc copies them into the .d.ts files verbatim. The packages are
// "type": "module", so under moduleResolution node16/nodenext TypeScript treats
// those .d.ts files as ESM and cannot resolve `./renderer` — the consumer's types
// silently degrade. `./renderer.js` resolves in every mode.
//
//   node ../../scripts/dts-extensions.mjs [dist]
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const dist = resolve(process.argv[2] ?? 'dist');
const SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]*)\2/g;

function* declarations(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* declarations(path);
    else if (name.endsWith('.d.ts')) yield path;
  }
}

function withExtension(file, spec) {
  if (/\.(m|c)?js$/.test(spec)) return spec;
  const base = resolve(dirname(file), spec);
  if (existsSync(`${base}.d.ts`)) return `${spec}.js`;
  if (existsSync(join(base, 'index.d.ts'))) return `${spec.replace(/\/$/, '')}/index.js`;
  throw new Error(`${file}: cannot resolve declaration import '${spec}'`);
}

let files = 0;
let rewritten = 0;
for (const file of declarations(dist)) {
  const text = readFileSync(file, 'utf8');
  const next = text.replace(SPECIFIER, (_, lead, quote, spec) => {
    const out = withExtension(file, spec);
    if (out !== spec) rewritten++;
    return `${lead}${quote}${out}${quote}`;
  });
  files++;
  if (next !== text) writeFileSync(file, next);
}
console.log(`dts-extensions: ${rewritten} relative imports in ${files} declaration files`);
