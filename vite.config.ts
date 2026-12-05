import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

/** Identifiant de version affiché dans « À propos » : APP_VERSION, sinon le commit courant. */
function appVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

/** `src/content/data/level-5.json` → `content-level-5` : un fichier par niveau et par fichier de tracés. */
function contentChunk(id: string): string | null {
  const m = /[\\/]src[\\/]content[\\/]data[\\/]((?:level|strokes)-\d+)\.json$/.exec(id);
  return m ? `content-${m[1]}` : null;
}

export default defineConfig({
  base: '/kanji-app/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion()),
  },
  build: {
    // Plancher réel des feuilles de style : la mise en page dépend de :has(). En visant ces versions, le
    // minifieur garde les replis utiles (height: 100vh avant 100dvh) au lieu de les retirer.
    cssTarget: ['chrome105', 'edge105', 'safari15.4', 'ios15.4', 'firefox121'],
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: contentChunk, debugName: 'contenu', test: /[\\/]src[\\/]content[\\/]data[\\/]/ }],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      workbox: {
        // Tout le build est précaché à la première visite (contenu et tracés de chaque niveau compris).
        globPatterns: ['**/*.{js,css,html,png,svg,json,woff2,ico,webmanifest,txt,TXT}'],
        // Au-delà, Workbox ignorerait le fichier (simple avertissement) : marge pour les tracés des niveaux à venir.
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
        // La nouvelle version attend : elle n'est activée qu'à l'accueil ou au lancement suivant (src/ui/updates.ts).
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
        background_color: '#f4efe4',
        theme_color: '#f4efe4',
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
