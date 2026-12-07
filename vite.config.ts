import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { renderHtml } from './shared/seo.ts';

// In dev, fill the page's SEO placeholders. In production the game server fills them per request,
// with the real domain, so the build keeps them as they are.
const devSeo = (): Plugin => ({
  name: 'tile-rush-dev-seo',
  apply: 'serve',
  transformIndexHtml: (html) => renderHtml(html, { siteUrl: 'http://localhost:5173' }),
});

// In dev, the client runs on :5173 and forwards realtime traffic to the game server on :3001.
export default defineConfig({
  plugins: [react(), devSeo()],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': { target: 'http://localhost:3001', ws: true },
    },
  },
});
