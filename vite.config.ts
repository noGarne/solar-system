import { defineConfig } from 'vite';

// Relative base so the production build works under any subpath
// (e.g. a GitHub Pages project site served from /<repo>/).
export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: false,
  },
});
