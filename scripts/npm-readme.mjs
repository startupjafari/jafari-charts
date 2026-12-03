// prepack of @startupjafari/charts: the repository README becomes the package
// README. Its relative links (CHANGELOG.md, LICENSE, docs) point at files that
// are not in the tarball, and npmjs.com would resolve them against the package
// directory, so they are rewritten to the GitHub files of the release tag.
//
//   node ../../scripts/npm-readme.mjs          (run from packages/charts)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const repo = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
const base = `${repo}/blob/v${pkg.version}/`;

const readme = readFileSync(resolve(root, 'README.md'), 'utf8').replace(
  /(\]\(|<a href=")(?![a-z][a-z0-9+.-]*:|#|\/)([^)"\s]+)/gi,
  (_, lead, target) => `${lead}${base}${target.replace(/^\.\//, '')}`,
);
writeFileSync('README.md', readme);
