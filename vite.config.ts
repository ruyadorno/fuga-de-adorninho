import { type Plugin, runnerImport } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Every sticker of the album gets a small page of its own in the build, at `s/<id>/`. A shared
 * link to one shows that sticker in a chat, which one page for the whole game could not do.
 * The pages are written from the same words as the game (src/strings.ts).
 */
function stickerPages(): Plugin {
  return {
    name: 'sticker-pages',
    apply: 'build',
    async generateBundle() {
      const { module } = await runnerImport<typeof import('./src/game/stickerPage')>('./src/game/stickerPage.ts');
      for (const page of module.stickerPages()) this.emitFile({ type: 'asset', fileName: page.file, source: page.html });
    },
  };
}

// The game is a static page. `base: './'` keeps every asset URL relative, so the
// same build works on GitHub Pages under /fuga-de-adorninho/ and on any other host.
export default defineConfig({
  base: './',
  plugins: [stickerPages()],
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
