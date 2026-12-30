import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icono.svg'],
      manifest: {
        name: 'Táchira Emergencia',
        short_name: 'Emergencia',
        description: 'Directorio de servicios de salud y emergencia de San Cristóbal, Táchira',
        lang: 'es',
        start_url: '/',
        display: 'standalone',
        theme_color: '#b91c1c',
        background_color: '#f9fafb',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icono-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // La shell completa (incluido el mapa) queda precargada: la app abre sin señal.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Teselas ya vistas: se sirven de la caché y se ven sin conexión.
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'teselas-osm',
              expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  // El .env vive en la raíz del monorepo.
  envDir: '..',
  server: {
    port: 5173,
    // En desarrollo, /api se sirve desde el backend local (mismo origen, sin CORS).
    proxy: { '/api': 'http://localhost:3000' },
  },
  // `npm run preview` sirve la compilación (con service worker) contra el mismo backend.
  // Usa el puerto de desarrollo porque es el origen que la API admite por CORS.
  preview: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    coverage: { provider: 'v8', include: ['src/**'], exclude: ['src/main.jsx'] },
  },
});
