import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const libs = ['jafari', 'chartjs', 'echarts', 'uplot'];

// One static page per library, production mode. Workspace packages resolve to their built
// `dist` (no source condition), exactly as in an app that installs them from npm.
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  plugins: [react()],
  logLevel: 'warn',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: Object.fromEntries(
        libs.map((lib) => [lib, resolve(import.meta.dirname, 'pages', lib, 'index.html')]),
      ),
    },
  },
});
