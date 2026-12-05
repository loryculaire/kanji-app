// Mise à jour : deux builds successifs servis à la même adresse (serveur propre à ce fichier, dossiers de
// build distincts de dist). La version 2 s'installe en arrière-plan et ne prend la main qu'au lancement
// suivant ; les données restent intactes.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { build } from 'vite';
import { creerSelection, semerCartesIntroduites } from './helpers/app';
import { startStaticServer, type StaticServer } from './helpers/staticServer';

let tmp: string;
let server: StaticServer;
let pageErrors: string[] = [];

async function construire(version: string): Promise<string> {
  const outDir = join(tmp, version);
  process.env.APP_VERSION = version;
  try {
    await build({ logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  } finally {
    delete process.env.APP_VERSION;
  }
  return outDir;
}

let v1: string;
let v2: string;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  tmp = mkdtempSync(join(tmpdir(), 'kanji-maj-'));
  v1 = await construire('essai-v1');
  v2 = await construire('essai-v2');
  server = await startStaticServer(v1);
});

test.afterAll(async () => {
  await server?.close();
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});

function suivre(page: Page): Page {
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  return page;
}

/** Lance l'app dans un nouvel onglet (les autres sont fermés) et renvoie la version affichée dans « À propos ». */
async function lancer(context: BrowserContext): Promise<{ page: Page; version: string }> {
  for (const p of context.pages()) await p.close();
  const page = suivre(await context.newPage());
  await page.goto(`${server.url}#a-propos`);
  const ligne = page.getByTestId('version-app');
  await expect(ligne).toBeVisible();
  const version = (await ligne.innerText()).replace(/^.*:\s*/, '').trim();
  await page.evaluate(() => {
    location.hash = '';
  });
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  return { page, version };
}

async function compterEtats(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const n = await new Promise<number>((res, rej) => {
      const r = db.transaction('states').objectStore('states').count();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return n;
  });
}

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

test('version 2 servie : la version 1 tourne encore à la visite suivante, la 2 au lancement d’après, données intactes', async ({
  context,
}) => {
  // Première visite : version 1 installée, données créées.
  const premier = await lancer(context);
  expect(premier.version).toBe('essai-v1');
  await premier.page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await creerSelection(premier.page, 'Cours', ['日', '本']);
  await semerCartesIntroduites(premier.page, ['日']);
  expect(await compterEtats(premier.page)).toBe(3);

  // Le site publie la version 2.
  server.serve(v2);

  // Visite suivante : la version 1, en cache, répond ; la 2 s'installe en arrière-plan et attend.
  const deuxieme = await lancer(context);
  expect(deuxieme.version).toBe('essai-v1');
  await deuxieme.page.evaluate(() => {
    (window as unknown as { __marque: boolean }).__marque = true;
  });
  await expect
    .poll(() => deuxieme.page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), {
      timeout: 15_000,
    })
    .toBe(true);
  // Pas de rechargement surprise : la page, la séance éventuelle et la version 1 restent en place.
  await deuxieme.page.waitForTimeout(500);
  expect(await deuxieme.page.evaluate(() => (window as unknown as { __marque?: boolean }).__marque)).toBe(true);
  await expect(deuxieme.page.getByRole('listitem').filter({ hasText: 'Cours' })).toBeVisible();

  // Lancement d'après : la version 2 tourne, sélections et états intacts.
  const troisieme = await lancer(context);
  expect(troisieme.version).toBe('essai-v2');
  await expect(troisieme.page.getByRole('listitem').filter({ hasText: 'Cours' })).toBeVisible();
  expect(await compterEtats(troisieme.page)).toBe(3);
});
