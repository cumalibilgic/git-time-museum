import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  root: import.meta.dirname,
  // Relative URLs work below any GitHub Pages project path.
  base: mode === 'pages' ? './' : '/',
  plugins: [react()],
  build: {
    outDir: mode === 'pages' ? 'dist-pages' : 'dist',
    emptyOutDir: true,
    // The content security policy of the server does not allow inlined fonts.
    assetsInlineLimit: 0,
    // Three.js is one lazily loaded chunk of about this size.
    chunkSizeWarningLimit: 900,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // The server compares Host and Origin, so the proxy must not rewrite Host.
    proxy: { '/api': { target: 'http://127.0.0.1:4310', changeOrigin: false } },
  },
}));
