import { defineConfig } from 'astro/config';

// Static site. Everything is emitted as separate files so the Content Security Policy
// can stay strict: no inline scripts or styles.
export default defineConfig({
  site: 'https://www.stabyl.ai',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
    inlineStylesheets: 'never',
  },
  devToolbar: { enabled: false },
  vite: {
    build: {
      assetsInlineLimit: 0,
    },
  },
});
