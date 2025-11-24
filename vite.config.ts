import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig({
  plugins: [cloudflare()],
  optimizeDeps: {
    exclude: ['@livestore/wa-sqlite'],
  },
  worker: {
    format: 'es', // Required for LiveStore workers
  },
  build: {
    sourcemap: true,
    minify: false,
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  server: {
    fs: {
      strict: false,
    },
  },
});
