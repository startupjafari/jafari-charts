// Release helper for the GitHub "Release" workflow (also usable locally).
//
//   node scripts/release.mjs version            print the shared package version
//   node scripts/release.mjs check-tag vX.Y.Z   every package is at X.Y.Z and CHANGELOG.md
//                                              has a dated X.Y.Z section and link
//   node scripts/release.mjs pack DIR           pnpm pack every package into DIR
//   node scripts/release.mjs publish DIR [--dry-run]
//                                              npm publish the tarballs in dependency
//                                              order, skipping versions already on npm
//                                              (prereleases under the "next" dist-tag)
//   node scripts/release.mjs notes vX.Y.Z       the CHANGELOG section of that version,
//                                              with its compare link
//
// pnpm packs (it rewrites workspace:* ranges and applies publishConfig);
// npm publishes (provenance and npm trusted publishing).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
// Dependency order: a package is published after everything it depends on.
const PACKAGES = [
  'core',
  'themes',
  'canvas',
  'webgl',
  'export',
  'react',
  'charts',
  'vue',
  'svelte',
];

const manifest = (dir) =>
  JSON.parse(readFileSync(join(root, 'packages', dir, 'package.json'), 'utf8'));
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { cwd: root, encoding: 'utf8', ...opts });
const fail = (msg) => {
  console.error(`release: ${msg}`);
  process.exit(1);
};

function version() {
  const versions = new Set(PACKAGES.map((d) => manifest(d).version));
  if (versions.size !== 1) fail(`packages disagree on the version: ${[...versions].join(', ')}`);
  return [...versions][0];
}

function checkTag(tag) {
  const v = version();
  if (tag !== `v${v}`) fail(`tag ${tag} does not match the package version ${v}`);
  changelog(v); // fail before publishing, not at the GitHub release after it
  console.log(`tag ${tag} matches every package and has a CHANGELOG section`);
}

function pack(dir) {
  const out = resolve(dir);
  mkdirSync(out, { recursive: true });
  const order = [];
  for (const d of PACKAGES) {
    const { name, version: v } = manifest(d);
    const before = new Set(readdirSync(out));
    run('pnpm', ['pack', '--pack-destination', out], { cwd: join(root, 'packages', d) });
    const file = readdirSync(out).find((f) => !before.has(f) && f.endsWith('.tgz'));
    if (!file) fail(`pnpm pack produced no tarball for ${name}`);
    order.push(`${name} ${v} ${file}`);
  }
  writeFileSync(join(out, 'order.txt'), `${order.join('\n')}\n`);
  console.log(order.join('\n'));
}

function published(name, v) {
  try {
    return run('npm', ['view', `${name}@${v}`, 'version'], { stdio: 'pipe' }).trim() === v;
  } catch {
    return false; // 404: not published yet
  }
}

function publish(dir, dryRun) {
  const out = resolve(dir);
  const lines = readFileSync(join(out, 'order.txt'), 'utf8').trim().split('\n');
  for (const line of lines) {
    const [name, v, file] = line.split(' ');
    if (published(name, v)) {
      console.log(`${name}@${v} is already on npm, skipped`);
      continue;
    }
    const args = ['publish', join(out, file), '--access', 'public'];
    // A prerelease (1.1.0-beta.1) must not become "latest".
    if (v.includes('-')) args.push('--tag', 'next');
    if (dryRun) args.push('--dry-run');
    else if (process.env.GITHUB_ACTIONS === 'true') args.push('--provenance');
    run('npm', args, { stdio: 'inherit' });
  }
}

// The "## [X.Y.Z] - YYYY-MM-DD" section of CHANGELOG.md and its "[X.Y.Z]: url"
// link (a compare link from the previous tag, or the release page for the first).
function changelog(v) {
  const text = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  const ver = v.replace(/[.+]/g, '\\$&');
  const heading = new RegExp(`^## \\[${ver}\\](.*)$`, 'm').exec(text);
  if (!heading) fail(`CHANGELOG.md has no "## [${v}]" section`);
  if (!/^ - \d{4}-\d{2}-\d{2}\s*$/.test(heading[1]))
    fail(`CHANGELOG.md: write the ${v} heading as "## [${v}] - YYYY-MM-DD"`);
  const rest = text.slice(heading.index + heading[0].length);
  const end = rest.search(/^## \[|^\[[^\]]+\]: /m);
  const body = (end < 0 ? rest : rest.slice(0, end)).trim();
  if (!body) fail(`CHANGELOG.md: the ${v} section is empty`);
  const link = new RegExp(`^\\[${ver}\\]: (\\S+)\\s*$`, 'm').exec(text);
  if (!link) fail(`CHANGELOG.md has no "[${v}]: …" link at the bottom`);
  const unreleased = /^\[Unreleased\]: (\S+)\s*$/m.exec(text);
  if (unreleased && !unreleased[1].includes(`/compare/v${v}...`))
    console.warn(`release: warning: the [Unreleased] link does not compare from v${v}`);
  return { body, link: link[1] };
}

function notes(tag) {
  const { body, link } = changelog(tag.replace(/^v/, ''));
  const footer = link.includes('/compare/') ? `\n\n**Full changelog**: ${link}` : '';
  process.stdout.write(`${body}${footer}\n`);
}

const [command, arg, flag] = process.argv.slice(2);
switch (command) {
  case 'version':
    console.log(version());
    break;
  case 'check-tag':
    checkTag(arg ?? fail('check-tag needs a tag'));
    break;
  case 'pack':
    pack(arg ?? fail('pack needs a directory'));
    break;
  case 'publish':
    publish(arg ?? fail('publish needs a directory'), flag === '--dry-run');
    break;
  case 'notes':
    notes(arg ?? fail('notes needs a tag'));
    break;
  default:
    fail('usage: release.mjs version|check-tag|pack|publish|notes');
}
