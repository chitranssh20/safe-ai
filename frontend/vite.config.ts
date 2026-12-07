import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API server port. Keep in step with backend/config.ts (both read PORT).
const apiPort = Number(process.env.PORT || 4173);

export default defineConfig({
  plugins: [react()],
  server: {
    // `npm run dev`: Vite serves the page with hot reload and forwards API calls to Express.
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
