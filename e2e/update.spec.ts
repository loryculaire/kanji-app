// Mise à jour : deux builds successifs servis à la même adresse (serveur propre à ce fichier, dossiers de
// build distincts de dist). Une nouvelle version publiée s'installe en arrière-plan ; elle ne s'applique
// que sur l'accueil (jamais pendant une séance), ou au lancement suivant ; les données restent intactes.
//
// Ce fichier ne tourne que sur le profil « iphone » (voir testIgnore dans playwright.config.ts) : les deux
// builds et le service worker ne dépendent pas du profil, et chaque build coûte plusieurs secondes.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { build } from 'vite';
import { creerSelection, journal, lancerSeance, semerCartesIntroduites } from './helpers/app';
import { startStaticServer, type StaticServer } from './helpers/staticServer';

// Un seul worker pour tout le fichier : les deux builds sont faits une fois.
test.describe.configure({ mode: 'serial' });

let tmp: string;
let server: StaticServer;
let pageErrors: string[] = [];

interface Build {
  dir: string;
  /** Script principal référencé par index.html : il identifie la version qui tourne. */
  script: string;
}

async function construire(version: string): Promise<Build> {
  const dir = join(tmp, version);
  process.env.APP_VERSION = version;
  try {
    await build({ logLevel: 'silent', build: { outDir: dir, emptyOutDir: true } });
  } finally {
    delete process.env.APP_VERSION;
  }
  const script = /<script type="module"[^>]*src="([^"]+)"/.exec(readFileSync(join(dir, 'index.html'), 'utf8'))![1];
  return { dir, script: new URL(script, 'http://x/kanji-app/').pathname };
}

let v1: Build;
let v2: Build;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  tmp = mkdtempSync(join(tmpdir(), 'kanji-maj-'));
  v1 = await construire('essai-v1');
  v2 = await construire('essai-v2');
  expect(v1.script).not.toBe(v2.script);
  server = await startStaticServer(v1.dir);
});

test.afterAll(async () => {
  await server?.close();
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});

test.beforeEach(() => {
  pageErrors = [];
  server.serve(v1.dir);
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

function suivre(page: Page): Page {
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  return page;
}

/** Script principal de la page affichée (null pendant un rechargement). */
async function scriptCourant(page: Page): Promise<string | null> {
  try {
    return await page.evaluate(() => {
      const s = document.querySelector<HTMLScriptElement>('script[type=module][src]');
      return s ? new URL(s.src).pathname : null;
    });
  } catch {
    return null;
  }
}

/** Lance l'app à l'accueil dans un nouvel onglet, les autres étant fermés. */
async function lancer(context: BrowserContext): Promise<Page> {
  for (const p of context.pages()) await p.close();
  const page = suivre(await context.newPage());
  await page.goto(server.url);
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  return page;
}

/** Première installation (v1) avec une sélection et trois états, puis relance : la v1 contrôle la page. */
async function installerV1(context: BrowserContext): Promise<Page> {
  const page = await lancer(context);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await creerSelection(page, 'Cours', ['日', '本']);
  await semerCartesIntroduites(page, ['日']);
  const relance = await lancer(context);
  await expect.poll(() => relance.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  expect(await scriptCourant(relance)).toBe(v1.script);
  return relance;
}

/** Simule le retour de l'app au premier plan (une PWA ramenée de l'arrière-plan ne navigue pas). */
async function premierPlan(page: Page): Promise<void> {
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

const workerEnAttente = (page: Page) =>
  page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);

async function compter(page: Page, magasin: string): Promise<number> {
  return page.evaluate(async (nom) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const n = await new Promise<number>((res, rej) => {
      const r = db.transaction(nom).objectStore(nom).count();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return n;
  }, magasin);
}

test('version 2 publiée pendant que l’accueil est ouvert : au retour au premier plan, la v2 tourne, données intactes', async ({
  context,
}) => {
  const page = await installerV1(context);
  server.serve(v2.dir);
  await premierPlan(page);
  await expect.poll(() => scriptCourant(page), { timeout: 15_000 }).toBe(v2.script);
  await expect(page.getByRole('listitem').filter({ hasText: 'Cours' })).toBeVisible();
  expect(await compter(page, 'selections')).toBe(1);
  expect(await compter(page, 'states')).toBe(3);
  await page.goto(`${server.url}#a-propos`);
  await expect(page.getByTestId('version-app')).toHaveText('Version de l’app : essai-v2');
});

test('version 2 publiée pendant une séance : la séance continue en v1, puis la v2 s’applique au retour à l’accueil', async ({
  context,
}) => {
  const page = await installerV1(context);
  await lancerSeance(page, 'Cours', 'Lecture');
  await expect(page.getByTestId('recto')).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { __marque: boolean }).__marque = true;
  });

  server.serve(v2.dir);
  await premierPlan(page);
  // La v2 est installée et attend.
  await expect.poll(() => workerEnAttente(page), { timeout: 15_000 }).toBe(true);

  // La séance continue en v1 et la réponse est enregistrée ; un nouveau retour au premier plan n'y change rien.
  await page.getByRole('button', { name: 'Montrer', exact: true }).click();
  await page.getByTestId('notes').getByRole('button', { name: /^Correct/ }).click();
  await expect.poll(async () => (await journal(page)).length).toBe(1);
  await premierPlan(page);
  await expect(page.getByTestId('recto').or(page.getByRole('heading', { name: 'Séance terminée' }))).toBeVisible();
  // Pas de rechargement : le marqueur posé dans la page avant la publication est toujours là.
  expect(await page.evaluate(() => (window as unknown as { __marque?: boolean }).__marque)).toBe(true);
  expect(await scriptCourant(page)).toBe(v1.script);
  expect(await workerEnAttente(page)).toBe(true);

  // Retour à l'accueil : la v2 prend la main, réponses et données conservées.
  await page.getByRole('link', { name: /^(Arrêter|Accueil)$/ }).click();
  await expect.poll(() => scriptCourant(page), { timeout: 15_000 }).toBe(v2.script);
  await expect(page.getByRole('listitem').filter({ hasText: 'Cours' })).toBeVisible();
  expect(await journal(page)).toHaveLength(1);
  expect(await compter(page, 'selections')).toBe(1);
});

test('hors de l’accueil, la version 2 attend ; elle tourne au lancement suivant', async ({ context }) => {
  const page = await installerV1(context);
  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  server.serve(v2.dir);
  await premierPlan(page);
  await expect.poll(() => workerEnAttente(page), { timeout: 15_000 }).toBe(true);
  expect(await scriptCourant(page)).toBe(v1.script);
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  const suivant = await lancer(context);
  expect(await scriptCourant(suivant)).toBe(v2.script);
  expect(await compter(suivant, 'states')).toBe(3);
});

test('deux onglets : la v2 s’applique dans celui à l’accueil ; celui en séance ne se recharge qu’au retour à l’accueil', async ({
  context,
}) => {
  const accueil = await installerV1(context);
  const seance = suivre(await context.newPage());
  await seance.goto(server.url);
  await expect(seance.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect.poll(() => seance.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await lancerSeance(seance, 'Cours', 'Lecture');
  await expect(seance.getByTestId('recto')).toBeVisible();
  await seance.evaluate(() => {
    (window as unknown as { __marque: boolean }).__marque = true;
  });

  server.serve(v2.dir);
  await premierPlan(accueil);
  await expect.poll(() => scriptCourant(accueil), { timeout: 15_000 }).toBe(v2.script);

  // L'onglet en séance est passé sous la v2 du service worker, sans se recharger : la carte reste là.
  await expect
    .poll(() => seance.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      return !!r?.active && !r.waiting && navigator.serviceWorker.controller?.scriptURL === r.active.scriptURL;
    }), { timeout: 15_000 })
    .toBe(true);
  await premierPlan(seance);
  await expect(seance.getByTestId('recto')).toBeVisible();
  expect(await seance.evaluate(() => (window as unknown as { __marque?: boolean }).__marque)).toBe(true);
  expect(await scriptCourant(seance)).toBe(v1.script);
  await seance.getByRole('button', { name: 'Montrer', exact: true }).click();
  await seance.getByTestId('notes').getByRole('button', { name: /^Correct/ }).click();
  await expect.poll(async () => (await journal(seance)).length).toBe(1);
  expect(await seance.evaluate(() => (window as unknown as { __marque?: boolean }).__marque)).toBe(true);

  // Retour à l'accueil : rechargement en v2, réponse conservée.
  await seance.getByRole('link', { name: /^(Arrêter|Accueil)$/ }).click();
  await expect.poll(() => scriptCourant(seance), { timeout: 15_000 }).toBe(v2.script);
  await expect(seance.getByRole('listitem').filter({ hasText: 'Cours' })).toBeVisible();
  expect(await journal(seance)).toHaveLength(1);
});
