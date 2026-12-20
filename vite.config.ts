import { defineConfig } from 'vitest/config';

// The game is a static page. `base: './'` keeps every asset URL relative, so the
// same build works on GitHub Pages under /fuga-de-adorninho/ and on any other host.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
  },
  server: {
    port: 5173,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
