import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // El .env vive en la raíz del monorepo.
  envDir: '..',
  server: {
    port: 5173,
    // En desarrollo, /api se sirve desde el backend local (mismo origen, sin CORS).
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    coverage: { provider: 'v8', include: ['src/**'], exclude: ['src/main.jsx'] },
  },
});
