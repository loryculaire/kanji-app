// Le build de production n'active pas le double montage de StrictMode : ce fichier lance donc un serveur
// Vite de développement, où React monte, démonte puis remonte chaque effet dans la même tâche.
import { test, expect } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { drawStroke, strokeData } from './helpers/strokes';

const PORT = 5179;
let server: ViteDevServer;

test.beforeAll(async () => {
  server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'silent' });
  await server.listen();
});

test.afterAll(async () => {
  await server?.close();
});

test('StrictMode (dev) : la zone garde son SVG après démontage et remontage dans la même tâche', async ({ page }) => {
  await page.goto(`http://localhost:${PORT}/kanji-app/#lab`);
  const zone = page.getByTestId('zone-trace');
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 1 / 4');
  await page.waitForTimeout(300);
  await expect(zone.locator('svg')).toHaveCount(1);
  await drawStroke(page, strokeData('日').medians[0]);
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 2 / 4');
});
