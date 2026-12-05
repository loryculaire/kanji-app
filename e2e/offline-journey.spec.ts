// Hors-ligne complet : tout ce que le build produit est en cache après la première visite, puis un
// parcours entier (sélection, une séance de chaque exercice, sauvegarde) se fait réseau coupé.
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test, expect, type Page } from './helpers/test';
import { creerSelection, journal, lancerSeance, ouvrirAccueil } from './helpers/app';

const DIST = join(process.cwd(), 'dist');
const DATA = join(process.cwd(), 'src', 'content', 'data');

let pageErrors: string[] = [];
let echecs: string[] = [];
let externes: string[] = [];

test.beforeEach(async ({ page, baseURL }) => {
  pageErrors = [];
  echecs = [];
  externes = [];
  const origine = new URL(baseURL!).origin;
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  page.on('requestfailed', (r) => echecs.push(`${r.url()} : ${r.failure()?.errorText}`));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.origin !== origine) externes.push(r.url());
  });
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
  expect(echecs).toEqual([]);
  expect(externes).toEqual([]);
});

/** Fichiers du build, chemins relatifs à `dist/`. */
function fichiersDuBuild(dir = DIST): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? fichiersDuBuild(p) : [relative(DIST, p).split('\\').join('/')];
  });
}

/** Chemins (relatifs à la base de l'app) de toutes les réponses mises en cache par le service worker. */
async function cheminsEnCache(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const base = new URL('./', location.href).pathname;
    const out: string[] = [];
    for (const nom of await caches.keys()) {
      for (const req of await (await caches.open(nom)).keys()) out.push(new URL(req.url).pathname.slice(base.length));
    }
    return out;
  });
}

async function installerCache(page: Page): Promise<void> {
  await ouvrirAccueil(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

test('après la première visite, tout le build est en cache, dont chaque fichier de contenu et de tracés', async ({
  page,
}) => {
  await installerCache(page);
  const enCache = await cheminsEnCache(page);

  // Le service worker et son moteur se mettent en cache eux-mêmes (cache des scripts du worker).
  const attendus = fichiersDuBuild().filter((f) => f !== 'sw.js' && !/^workbox-[\w-]+\.js$/.test(f));
  expect(attendus.length).toBeGreaterThan(5);
  for (const f of attendus) expect(enCache, `${f} absent du cache`).toContain(f);

  // Un fichier de l'app par fichier de contenu (niveaux et tracés), quel que soit le nombre de niveaux.
  const contenus = readdirSync(DATA).filter((n) => /^(level|strokes)-\d+\.json$/.test(n));
  expect(contenus).toEqual(expect.arrayContaining(['level-5.json', 'level-4.json', 'strokes-5.json', 'strokes-4.json']));
  for (const c of contenus) {
    const nom = c.replace(/\.json$/, '');
    expect(enCache.some((p) => new RegExp(`^assets/content-${nom}-[\\w-]+\\.js$`).test(p)), `${nom} absent du cache`).toBe(true);
  }
});

const LECTURES: Record<string, string> = { 映: 'えい', 画: 'が', 映画: 'えいが', 映す: 'うつす', 映る: 'うつる', 映える: 'はえる' };

/** Une carte quelle qu'elle soit : retournée puis notée, ou tracé abandonné, ou lecture tapée. */
async function repondreUneCarte(page: Page): Promise<void> {
  const notes = page.getByTestId('notes');
  const jeNeSaisPas = page.getByRole('button', { name: 'Je ne sais pas' });
  const champ = page.getByRole('textbox', { name: 'Lecture en kana' });
  const montrer = page.getByRole('button', { name: 'Montrer', exact: true });
  await expect(jeNeSaisPas.or(champ).or(montrer).first()).toBeVisible();
  if (await jeNeSaisPas.isVisible()) {
    await jeNeSaisPas.click();
    await notes.getByRole('button', { name: /^À revoir/ }).click();
  } else if (await champ.isVisible()) {
    const aide = page.getByRole('button', { name: 'Fermer l’aide' });
    if (await aide.isVisible()) await aide.click();
    await champ.fill(LECTURES[(await page.getByTestId('recto').innerText()).trim()]);
    await page.getByRole('button', { name: 'Valider' }).click();
    await notes.getByRole('button', { name: /^Correct/ }).click();
  } else {
    await montrer.click();
    await notes.getByRole('button', { name: /^Correct/ }).click();
  }
}

async function seance(page: Page, exercice: string): Promise<void> {
  const avant = (await journal(page)).length;
  await lancerSeance(page, 'Cours', exercice);
  await repondreUneCarte(page);
  await expect.poll(async () => (await journal(page)).length).toBe(avant + 1);
  await page.getByRole('link', { name: 'Arrêter' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
}

test('parcours complet réseau coupé : sélection, une séance de chaque exercice, sauvegarde, sans requête échouée', async ({
  page,
  context,
}) => {
  await installerCache(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('ligne-tout')).toBeVisible();

  await creerSelection(page, 'Cours', ['映', '画']);
  for (const ex of ['Lecture', 'Écriture', 'Kanji → kana']) await seance(page, ex);
  // Un élément ne reçoit qu'un nouvel exercice par jour : les exercices du mot 映画 viennent les jours suivants.
  for (const [jour, ex] of [[3, 'Rappel'], [4, 'Kana → kanji']] as const) {
    await page.clock.setSystemTime(new Date(2026, 2, jour, 10, 0, 0));
    await page.reload();
    await expect(page.getByTestId('ligne-tout')).toBeVisible();
    await seance(page, ex);
  }

  const exercices = (await journal(page)).map((l) => l.cardId.split('#')[1]);
  expect(exercices).toEqual(['lecture', 'ecriture', 'kanji-kana', 'rappel', 'kana-kanji']);

  await page.getByRole('link', { name: 'Sauvegarde' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('app-kanji-2026-03-04.json');
  await page.getByRole('button', { name: 'Oui, je l’ai' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde enregistrée');
});

test('« À propos » hors ligne : les textes de licence fournis avec l’app s’ouvrent sous /kanji-app/licences/', async ({
  page,
  context,
}) => {
  await installerCache(page);
  await context.setOffline(true);
  await page.goto('./#a-propos');
  await expect(page.getByRole('heading', { name: 'À propos' })).toBeVisible();
  const attendus: [lien: string, fichier: string, texte: string][] = [
    ['Texte de l’Arphic Public License', 'ARPHICPL.TXT', 'ARPHIC PUBLIC LICENSE'],
    ['Texte de la LGPL', 'LGPL.txt', 'GNU LESSER GENERAL PUBLIC LICENSE'],
    ['Notice d’animCJK', 'COPYING.txt', 'AnimCJK project'],
    ['Textes des licences des bibliothèques', 'bibliotheques.txt', 'Apache License'],
  ];
  for (const [lien, fichier, texte] of attendus) {
    const a = page.getByRole('link', { name: lien });
    await expect(a).toHaveAttribute('href', `/kanji-app/licences/${fichier}`);
    await a.click();
    await expect(page).toHaveURL(new RegExp(`/kanji-app/licences/${fichier.replace('.', '\\.')}$`));
    await expect(page.locator('body')).toContainText(texte);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'À propos' })).toBeVisible();
  }
});
