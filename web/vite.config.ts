import { defineConfig } from 'vite';

/** Proxies local API calls to the Cloudflare Worker during web development. */
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        headers: { Origin: 'http://127.0.0.1:8787' },
      },
    },
  },
});
