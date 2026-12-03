import { defineConfig } from 'vite';
import { libConfig } from '../../scripts/vite-lib.ts';

// `internal` is a separate entry (`@startupjafari/charts-core/internal`): engine internals
// shared by the sibling packages, outside semver and not re-exported by the main entry.
export default defineConfig(
  libConfig(import.meta.dirname, {
    entries: { index: 'src/index.ts', internal: 'src/internal.ts' },
  }),
);
