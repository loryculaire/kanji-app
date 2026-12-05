import { test, expect } from '@playwright/test';

test("l'app se recharge sans réseau", async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
});

test('aucune requête vers un autre hôte', async ({ page, baseURL }) => {
  const own = new URL(baseURL!).origin;
  const foreign: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== own) foreign.push(r.url());
  });
  await page.goto('./');
  await page.waitForLoadState('networkidle');
  expect(foreign).toEqual([]);
});
