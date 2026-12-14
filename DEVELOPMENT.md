# Jafari Charts — Development

## Requirements

- Node.js 24 (`.nvmrc`; Node ≥ 22.12 works). `deploy.sh` switches to it through nvm.
- pnpm 12 (`packageManager` field).
- curl (for `./deploy.sh status`); Docker for the browser suites in the pinned Playwright
  image (`./deploy.sh test --e2e`, `--visual`).
- Playwright Chromium for local e2e runs: `pnpm exec playwright install chromium`
  (the pinned Playwright 1.64.1 matches the browser already used by StudentHub).

`./deploy.sh doctor` checks all of it and that the ports are free.

## Running

Everything that starts, stops or switches the project goes through `deploy.sh` in the
repository root (`./deploy.sh help` lists it). Two components: `docs` — the site with the
documentation and the playground (default) — and `storybook`; `all` means both.

| Task                                     | Command                                                   |
| ---------------------------------------- | --------------------------------------------------------- |
| Check tools, versions, free ports        | `./deploy.sh doctor`                                      |
| Start the site (background)              | `./deploy.sh up` → http://localhost:5180                  |
| Start Storybook / both                   | `./deploy.sh up storybook` (:6006) / `./deploy.sh up all` |
| What runs, where                         | `./deploy.sh status`                                      |
| Follow a log                             | `./deploy.sh logs [docs\|storybook]` (`--no-follow`)      |
| Stop                                     | `./deploy.sh down [docs\|storybook\|all]`                 |
| Stop and drop logs, build output, caches | `./deploy.sh reset [component] [--yes]`                   |
| Build packages, static site, Storybook   | `./deploy.sh build`                                       |
| Everything the CI quality job runs       | `./deploy.sh test`                                        |
| Browser suites in the CI Docker image    | `./deploy.sh test --e2e [playwright args]`                |
| Visual baselines (Docker)                | `./deploy.sh test --visual [--update-snapshots]`          |
| Another branch or tag, and back          | `./deploy.sh switch <ref>`, `./deploy.sh switch -`        |
| Effective settings                       | `./deploy.sh config`                                      |

`up` installs the dependencies when `node_modules` is missing; `switch` refuses to run with
local changes, reinstalls them when the lockfile differs and rebuilds (`DEPLOY_SKIP_BUILD=1`
skips that). Ports and other settings: copy `deploy.env.example` to `deploy.env`, or set the
`DEPLOY_*` variables in the environment (for example `DEPLOY_PORT_DOCS=5190 ./deploy.sh up`).
Pid files and logs live in `.deploy/`. `./deploy.sh build` leaves the static site in
`apps/docs/dist` (relative URLs, servable from any sub-path); it is not deployed anywhere,
so `./deploy.sh server` exits with code 2. The sample datasets of the site and Storybook
are part of their source, so there is no `seed` either.

Dev servers and tests resolve workspace packages to their TypeScript sources
(`@startupjafari/source` export condition), so no build is needed while developing.
`pnpm size` and `pnpm pack:check` measure the built `dist` output.

## Individual checks

| Task                                 | Command                                                             |
| ------------------------------------ | ------------------------------------------------------------------- |
| Install                              | `pnpm install` (done by `deploy.sh` when missing)                   |
| Unit + component + SSR tests         | `pnpm test` (`pnpm test:watch`)                                     |
| Coverage                             | `pnpm test:coverage`                                                |
| E2E / visual / a11y (local Chromium) | `pnpm test:e2e`                                                     |
| Docs site E2E / a11y                 | `pnpm test:e2e:docs`                                                |
| Docs site visual baselines           | `pnpm test:visual:docs` (`…:update`; via `deploy.sh test --visual`) |
| Type check                           | `pnpm typecheck`                                                    |
| Lint / format                        | `pnpm lint`, `pnpm format`                                          |
| Build packages                       | `pnpm build`                                                        |
| Bundle budgets                       | `pnpm size` (after `pnpm build`)                                    |
| Package contents                     | `pnpm pack:check`                                                   |
| Benchmarks                           | `pnpm bench`                                                        |
| vs Chart.js, ECharts, uPlot          | `pnpm bench:compare` (Docker, `--quick`)                            |
| Performance targets (exit 1 on miss) | `pnpm bench:targets` (Docker)                                       |

## Layout

```
packages/core     math core (scales, geometry, layout, data, chart models)
packages/themes   tokens, CSS stylesheet, createTheme
packages/canvas   Canvas 2D renderer + the renderer contract (MarkRenderer, RendererModule)
packages/webgl    WebGL2 renderer (lazy; Canvas 2D fallback layer)
packages/react    React components (ChartView shell, primitives, charts)
packages/export   SVG/PNG/WebP/PDF/CSV/JSON export
packages/charts   @startupjafari/charts umbrella
packages/vue      Vue 3 component (mounts the React charts via createChart)
packages/svelte   Svelte action (mounts the React charts via createChart)
apps/docs         the site: documentation, chart builder and the playground scenes
                  (src/lab, `#/playground/<scene>`: fixtures for e2e/visual/bench)
benchmarks        size and performance scripts, committed results
benchmarks/compare  Benchmark Lab: one page per library, harness, runner (COMPARE.md)
tests/e2e         Playwright tests
scripts           build helpers (vite-lib, size, pack-check, release, screenshots)
```

## Conventions

- Strict TypeScript; no `any` (lint error); `noUncheckedIndexedAccess` on.
- The core must not import React or touch the DOM (lint-enforced).
- New math goes into the core with unit tests; React components stay thin.
- Every chart is a preset over a shared engine — never duplicate layout logic.
- Colours in marks are CSS colours or `var(--jc-*)` tokens; text uses text tokens.
- Prefer measured optimisations: add a benchmark or size scenario with the change.
- Commit messages: conventional style (`feat(core): …`, `fix(react): …`).

## Releasing

The nine packages in `packages/*` share one version. Apps and benchmarks are private. The
Vue and Svelte adapters (`packages/vue`, `packages/svelte`) were added after 1.0.0: configure
npm trusted publishing for them before their first release.

1. Bump `version` in every `packages/*/package.json` (and the root/apps for
   consistency); move the `[Unreleased]` notes in `CHANGELOG.md` under
   `## [x.y.z] - YYYY-MM-DD`, add the `[x.y.z]: …/compare/vPREV...vx.y.z` link and point
   `[Unreleased]` at `compare/vx.y.z...HEAD` (`node scripts/release.mjs notes vx.y.z`
   prints the release body; the workflow refuses to publish without the dated section
   and its link). Check the version in the README status line.
2. Verify from a clean tree: `pnpm release:check` (clean, format, lint, types,
   tests, build, size budgets, `pack:check`: tarball contents, then a consumer project
   that installs the tarballs and server-renders from them and type-checks every subpath
   with `moduleResolution` node16 and bundler, once with React 19 and once with 18).
3. Commit `chore(release): x.y.z` on a branch from `develop`, merge it into `develop`, then
   merge `develop` into `main` (pull request, CI green — see [CONTRIBUTING.md](CONTRIBUTING.md)).
   Then tag `main` and push the tag:

   ```bash
   git tag -a vx.y.z -m "Jafari Charts x.y.z" && git push origin vx.y.z
   ```

   The **Release** workflow (`.github/workflows/release.yml`) checks that the tag matches
   every package version and has its `CHANGELOG.md` section, runs `pnpm release:check`,
   packs with pnpm (rewriting `workspace:*` and applying `publishConfig.exports`, which
   drops the `@startupjafari/source` condition), publishes the tarballs with npm in
   dependency order with provenance (versions already on npm are skipped, so a failed run
   can be re-run; a prerelease such as `1.1.0-beta.1` goes to the `next` dist-tag) and
   creates the GitHub release from the `CHANGELOG.md` section and its compare link. Running the workflow by
   hand, or a pull request touching it, does everything except publishing.

   npm credentials: configure npm trusted publishing for each of the nine packages
   (package settings → Trusted Publisher → GitHub Actions, repository
   `startupjafari/jafari-charts`, workflow `release.yml`); until then the workflow uses the
   `NPM_TOKEN` secret (a granular token with read and write access to `@startupjafari`):
   `gh secret set NPM_TOKEN -R startupjafari/jafari-charts`.

4. Manual fallback, as the npm user `startupjafari` (two-factor authentication on):

   ```bash
   npm whoami                                        # must print startupjafari
   node scripts/release.mjs pack release             # pnpm pack, dependency order
   node scripts/release.mjs publish release --dry-run
   node scripts/release.mjs publish release          # npm may ask for a one-time password
   ```

5. Check: `npm view @startupjafari/charts version`, then install the package in a fresh
   app.

## Progress log

### 2026-12-04 — release 1.0.0

- 1.0.0 was never tagged on 2026-12-03, so the owner decided to release it with everything
  merged since: the `[Unreleased]` notes (WebGL renderer, the eleven new chart types,
  PDF/JSON export, plugins, `createChart` with the Vue and Svelte adapters, Benchmark Lab)
  moved into the 1.0.0 section, dated 2026-12-04. `pnpm release:check` passes.
- Published by the Release workflow from tag `v1.0.0` with the `NPM_TOKEN` secret;
  `@startupjafari/charts-webgl`, `-vue` and `-svelte` are new on npm, so trusted publishing
  can be configured for them only now.

### 2026-12-03 — release 1.0.0 prepared

- Branch `release/v1.0.0`: smooth motion steps 1–3 (cartesian charts animate the view,
  ticks flow, hidden series fade, values carried over by x or label) and `DrillDown`
  with the morph between levels (any chart into any chart, to any depth).
- One documented breaking change since 0.1.0 (API-REVIEW-1.0.md item 1): the core lists
  its public API explicitly and the 130 `@internal` engine names (chart models, layout,
  motion, transitions, zoom glue) moved to `@startupjafari/charts-core/internal`, outside
  semver and not re-exported by `@startupjafari/charts/core`. Otherwise additions,
  read-only constants, the removed `Orientation` type and deprecations (all in
  `CHANGELOG.md` 1.0.0, checked against `git diff v0.1.0`). StudentHub imports nothing
  from the core. Type-level note: `ChartMessages` gained the required
  `drilldown` and `drillLevel`; `messages` overrides are `Partial`, so only a complete
  custom `ChartMessages` object needs them. Recorded in `CHANGELOG.md` 1.0.0 and on the
  docs Installation page ("Upgrading from 0.1").
- Docs: README, ROADMAP (Phases 8–9; steps 4–5 of smooth motion — canvas render loop and
  minimap — deferred to "After 1.0") and the site's status notes now state the 1.0
  stability promise (Semantic Versioning for the public API) in en/ru/kk; the site counts
  20 chart types plus `DrillDown`.
- Remaining for the release (owner): bump the six packages to 1.0.0, run
  `pnpm release:check`, refresh the docs visual baselines that show the version (Docker),
  tag `v1.0.0`.

### 2026-11-27 — release 0.1.0 prepared

- Repository moved to github.com/startupjafari/jafari-charts (history authored by
  startupjafari). CI green: quality, React 18, browser suite.
- `CHANGELOG.md` 0.1.0, tag `v0.1.0`; npm publish is done by the owner (see
  "Releasing").
- Packages renamed from `@jafari/*` to `@startupjafari/*` before the first npm
  publish: the `@jafari` npm scope belongs to someone else, the owner's npm account
  is `startupjafari`. The `@startupjafari/source` export condition was renamed too.

### 2026-11-26 (later) — owner approved publishing and integration

- MIT confirmed; repository to be public on GitHub; npm publish (scope decided on 2026-11-27: `@startupjafari`).
- Added: export tests in browsers, Firefox/WebKit/mobile Safari runs and visual
  baselines in Docker (173 tests pass in the container), zoom/pan/brush for
  scatter, category axes and calendar, controlled calendar/treemap state, shared
  en/ru/kk messages, Russian docs, localised chart names.

### 2026-11-26 — Phases 1–6 complete; 7 waiting for the owner

- All 20 chart types implemented on two shared engines (cartesian, polar) plus
  dedicated models (heatmap, calendar, scatter, radar, funnel, treemap); every
  model is pure, in the core, and unit-tested.
- Tests: 318 unit/component/SSR/hydration tests (Vitest, also green on React
  18.3), 51 Playwright tests (interaction, touch, zoom/brush, locales,
  responsive 320–1440 px, axe in both themes, 116 visual baselines).
- Sizes (gzip, consumer build): base core 9.9 KB; React layer for LineChart
  13.8 KB; LineChart with all core it needs + CSS 33.3 KB; everything 65.8 KB.
  Next.js 15 route with LineChart + DonutChart: 41 KB (optimizePackageImports).
- Benchmarks: benchmarks/results/REPORT.md (browser), core.json (µs-level hit
  tests), leak check (no leak). Two performance fixes came from them: canvas
  path flushing and separate static/interactive SVG layers.
- Storybook, docs site (33 routes), CI.

#### StudentHub analysis (read-only, Phase 7 preparation)

- Recharts is used only in `apps/web/src/shared/ui/chart/` (bar, line/area,
  stacked bar) by ~7 dashboards; hand-rolled sparkline/meter elsewhere.
- Needs covered: row data (their props are column-oriented — a thin adapter),
  `syncId` (added for this), external series focus (`highlightedSeries`),
  `class="dark"` theming (next-themes) via `theme="auto"`, `kk`/`ru`/`en` locales
  (Kazakh ICU fallback added), charts loaded with `next/dynamic({ ssr: false })`.
- Their rules require owner approval: new dependencies are a stop point
  (`AGENTS.md`), `docs/FRONTEND_RULES.md` §1 mandates Recharts, and
  `docs/DESIGN_SYSTEM.md` §12/§17 must be updated with any chart change.
  Their commits must not carry AI attribution trailers.

Next: the owner's decisions on Phase 7 (StudentHub) and on npm publishing /
repository visibility; then a GPU-machine benchmark to revisit canvas thresholds.
