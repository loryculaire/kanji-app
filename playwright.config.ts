import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/kanji-app/',
    serviceWorkers: 'allow',
  },
  projects: [
    {
      name: 'iphone',
      use: {
        ...devices['iPhone 13'],
        browserName: 'chromium',
        // PW_CHROMIUM_PATH : chemin d'un Chromium déjà installé (facultatif).
        launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
      },
    },
    {
      name: 'android',
      // update.spec.ts construit deux versions de l'app et ne dépend pas du profil : joué une fois, sur « iphone ».
      testIgnore: /update\.spec\.ts$/,
      use: {
        ...devices['Pixel 7'],
        browserName: 'chromium',
        launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
      },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/kanji-app/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
