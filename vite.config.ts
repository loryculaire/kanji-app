import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/kanji-app/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json,woff2,ico,webmanifest}'],
        skipWaiting: false,
        clientsClaim: false,
      },
      manifest: {
        name: 'Kanji',
        short_name: 'Kanji',
        lang: 'fr',
        start_url: '/kanji-app/',
        scope: '/kanji-app/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    passWithNoTests: true,
    include: ['src/**/*.test.{ts,tsx}', 'tools/**/*.test.ts'],
  },
});
