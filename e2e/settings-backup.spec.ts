import { readFileSync } from 'node:fs';
import { test, expect, type Page } from './helpers/test';
import { creerSelection, ouvrirAccueil, semerCartesIntroduites } from './helpers/app';

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  // Un lundi, 10 h, heure locale.
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const JOUR = 86_400_000;
const NOW = new Date(2026, 2, 2, 10, 0, 0).getTime();

async function ouvrirReglages(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
}

async function ouvrirSauvegarde(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Sauvegarde' }).click();
  await expect(page.getByRole('heading', { name: 'Sauvegarde' })).toBeVisible();
}

/** Insère des lignes de journal (cartes et dates) directement en base. */
async function semerJournal(page: Page, ats: number[]): Promise<void> {
  await page.evaluate(async (list) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('log', 'readwrite');
    for (const at of list) {
      tx.objectStore('log').add({ cardId: '日#lecture', at, rating: 'good', free: false, studyDay: '2026-02-01' });
    }
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, ats);
}

async function lireReglagesBase(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const row = await new Promise<{ value: unknown } | undefined>((res, rej) => {
      const r = db.transaction('kv').objectStore('kv').get('settings');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return row?.value;
  });
}

test('réglages : défauts affichés, modifications conservées après rechargement', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await expect(page.getByLabel('Nouvelles cartes par jour')).toHaveValue('20');
  await expect(page.getByRole('radio', { name: 'Correction en direct' })).toBeChecked();
  await expect(page.getByLabel('Tolérance du tracé')).toHaveValue('1,3');
  await expect(page.getByRole('checkbox', { name: 'Contour gris visible' })).not.toBeChecked();
  await expect(page.getByRole('radio', { name: 'Côte à côte' })).toBeChecked();

  await page.getByLabel('Nouvelles cartes par jour').fill('35');
  await page.getByLabel('Nouvelles cartes par jour').blur();
  await page.getByRole('radio', { name: 'Tracé libre puis modèle' }).check();
  await page.getByLabel('Tolérance du tracé').fill('2,1');
  await page.getByLabel('Tolérance du tracé').blur();
  await page.getByRole('checkbox', { name: 'Contour gris visible' }).check();
  await page.getByRole('radio', { name: 'Superposé' }).check();
  await expect(page.getByRole('status')).toContainText('enregistré');
  expect(await lireReglagesBase(page)).toEqual({
    newPerDay: 35, tracingMode: 'free', leniency: 2.1, showOutline: true, compareMode: 'over',
  });

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  await expect(page.getByLabel('Nouvelles cartes par jour')).toHaveValue('35');
  await expect(page.getByRole('radio', { name: 'Tracé libre puis modèle' })).toBeChecked();
  await expect(page.getByLabel('Tolérance du tracé')).toHaveValue('2,1');
  await expect(page.getByRole('checkbox', { name: 'Contour gris visible' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Superposé' })).toBeChecked();
});

test('réglages : une valeur invalide est refusée à la perte du focus, l’ancienne valeur revient', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  const quota = page.getByLabel('Nouvelles cartes par jour');
  const tol = page.getByLabel('Tolérance du tracé');
  await quota.fill('201');
  await expect(page.getByRole('alert')).toHaveCount(0); // pas de validation à chaque frappe
  await quota.blur();
  await expect(page.getByRole('alert')).toContainText('entier entre 0 et 200');
  await expect(quota).toHaveValue('20');
  await tol.fill('0');
  await tol.blur();
  await expect(page.getByRole('alert')).toHaveCount(2);
  await expect(tol).toHaveValue('1,3');
  await expect(page.getByRole('status')).toHaveCount(0);
  expect(await lireReglagesBase(page)).toBeUndefined();
  // Une valeur valide ensuite : plus d'erreur sur ce champ, « enregistré » seulement sans erreur.
  await quota.fill('7');
  await quota.blur();
  await expect(page.getByRole('alert')).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveCount(0);
  await tol.focus();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await tol.blur(); // valeur rétablie, valide : rien à refuser
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('enregistré');
  expect(await lireReglagesBase(page)).toMatchObject({ newPerDay: 7, leniency: 1.3 });
});

test('le quota de nouvelles cartes par jour réglé ici s’applique à l’accueil', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '本', '映', '画']);
  await expect(page.getByRole('listitem').filter({ hasText: 'Cours' })).toContainText('0 dues · 4 nouv.');
  await ouvrirReglages(page);
  await page.getByLabel('Nouvelles cartes par jour').fill('2');
  await page.getByLabel('Nouvelles cartes par jour').blur();
  await expect(page.getByRole('status')).toContainText('enregistré');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Cours' })).toContainText('0 dues · 2 nouv.');
});

test('« Sauvegarder » (téléchargement) produit app-kanji-AAAA-MM-JJ.json relisible', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '本']);
  await semerCartesIntroduites(page, ['日']);
  await ouvrirSauvegarde(page);
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('app-kanji-2026-03-02.json');
  const file = JSON.parse(readFileSync((await download.path())!, 'utf8'));
  expect(file.app).toBe('app-kanji');
  expect(file.formatVersion).toBe(1);
  expect(file.selections).toHaveLength(1);
  expect(file.selections[0]).toMatchObject({ name: 'Cours', kanji: ['日', '本'] });
  expect(file.states).toHaveLength(3);
  expect(file.settings).toMatchObject({ newPerDay: 20 });
  // Après un téléchargement, l'app ne sait pas si le fichier est enregistré : elle le demande.
  await expect(page.getByRole('status')).toContainText('a été téléchargé');
  await expect(page.getByTestId('question-fichier')).toContainText('Le fichier est-il bien enregistré ?');
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  await page.getByRole('button', { name: 'Oui, je l’ai' }).click();
  await expect(page.getByTestId('question-fichier')).toBeHidden();
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeHidden();
  await expect(page.getByRole('status')).toContainText('Sauvegarde enregistrée');
});

test('téléchargement, puis « Non » à « Le fichier est-il bien enregistré ? » : rien n’est marqué, copie et nouvel essai proposés', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => undefined } });
  });
  await ouvrirAccueil(page);
  await semerJournal(page, [NOW - 15 * JOUR, NOW - JOUR]);
  await page.reload();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sauvegarder' }).click()]);
  await page.getByRole('button', { name: 'Non', exact: true }).click();
  await expect(page.getByTestId('question-fichier')).toBeHidden();
  const statut = page.getByRole('status');
  await expect(statut).toContainText('pas marquée comme faite');
  await expect(statut).toContainText('Copier le contenu');
  await expect(statut).toContainText('Réessaie « Sauvegarder »');
  await expect(page.getByRole('button', { name: 'Copier le contenu' })).toBeEnabled();
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
});

test('« Sauvegarder » par la feuille de partage quand elle accepte des fichiers', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __partage: { name: string; type: string; text: string }[] };
    w.__partage = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d: { files?: File[] }) => !!d?.files?.length });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d: { files: File[] }) => {
        for (const f of d.files) w.__partage.push({ name: f.name, type: f.type, text: await f.text() });
      },
    });
  });
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ouvrirSauvegarde(page);
  await page.getByRole('button', { name: 'Sauvegarder' }).click();
  // Partage abouti par la feuille de partage : marqué directement, sans question.
  await expect(page.getByRole('status')).toContainText('Sauvegarde remise');
  await expect(page.getByTestId('question-fichier')).toHaveCount(0);
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeHidden();
  const partage = await page.evaluate(() => (window as unknown as { __partage: unknown[] }).__partage);
  expect(partage).toHaveLength(1);
  const [f] = partage as { name: string; type: string; text: string }[];
  expect(f.name).toBe('app-kanji-2026-03-02.json');
  expect(f.type).toContain('application/json');
  expect(JSON.parse(f.text).selections).toHaveLength(1);
});

test('partage refusé (NotAllowedError) : repli sur le téléchargement, question, le rappel disparaît après « Oui, je l’ai »', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => {
        throw new DOMException('geste perdu', 'NotAllowedError');
      },
    });
  });
  await ouvrirAccueil(page);
  await semerJournal(page, [NOW - 15 * JOUR, NOW - JOUR]);
  await page.reload();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('app-kanji-2026-03-02.json');
  await expect(page.getByRole('status')).toContainText('téléchargé à la place');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sauvegarder' }).click()]);
  await page.getByRole('button', { name: 'Oui, je l’ai' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde enregistrée');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeHidden();
});

test('« Télécharger le fichier » est toujours là ; la sauvegarde est marquée après « Oui, je l’ai »', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirSauvegarde(page);
  const bouton = page.getByRole('button', { name: 'Télécharger le fichier' });
  await expect(bouton).toBeVisible();
  await expect(bouton).toBeEnabled();
  const [download] = await Promise.all([page.waitForEvent('download'), bouton.click()]);
  expect(download.suggestedFilename()).toBe('app-kanji-2026-03-02.json');
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  await page.getByRole('button', { name: 'Oui, je l’ai' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde enregistrée');
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeHidden();
});

test('« Copier le contenu » met la sauvegarde dans le presse-papiers sans la marquer faite : le rappel reste', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __copie: string };
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (t: string) => void (w.__copie = t) },
    });
  });
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await semerJournal(page, [NOW - 15 * JOUR, NOW - JOUR]);
  await page.reload();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  await page.getByRole('button', { name: 'Copier le contenu' }).click();
  const statut = page.getByRole('status');
  await expect(statut).toContainText('copié');
  await expect(statut).toContainText('colle-le dans un fichier');
  await expect(statut).not.toContainText('Sauvegarde remise');
  const copie = await page.evaluate(() => (window as unknown as { __copie: string }).__copie);
  expect(JSON.parse(copie).selections).toHaveLength(1);
  // Le presse-papiers n'est pas un fichier rangé : la date de sauvegarde ne bouge pas, le rappel reste.
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
});

test('annuler la feuille de partage n’enregistre pas la sauvegarde : le rappel reste', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => {
        throw new DOMException('annulé', 'AbortError');
      },
    });
  });
  await ouvrirAccueil(page);
  await semerJournal(page, [NOW - 15 * JOUR, NOW - JOUR]);
  await page.reload();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  await page.getByRole('button', { name: 'Sauvegarder' }).click();
  await expect(page.getByRole('status')).toContainText('annulé');
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
});

test('rappel de sauvegarde : visible après 15 jours de révisions, disparaît après « Sauvegarder »', async ({ page }) => {
  await ouvrirAccueil(page);
  await expect(page.getByTestId('rappel-sauvegarde')).toBeHidden();
  await semerJournal(page, [NOW - 15 * JOUR, NOW - JOUR]);
  await page.reload();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sauvegarder' }).click()]);
  await page.getByRole('button', { name: 'Oui, je l’ai' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde enregistrée');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeHidden();
});

async function fichierSauvegarde(page: Page, chemin: string): Promise<void> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  await download.saveAs(chemin);
}

/** Choisit le fichier dans le sélecteur de l'app (contenu lu ici, pour ne pas dépendre du chemin). */
async function choisirFichier(page: Page, chemin: string): Promise<void> {
  await page.locator('input[type=file]').setInputFiles({
    name: 'sauvegarde.json', mimeType: 'application/json', buffer: readFileSync(chemin),
  });
}

const lignes = (page: Page, nom: string) => page.getByRole('listitem').filter({ hasText: nom });

test('« Restaurer » : confirmation, annulation sans effet, puis remplacement et bilan', async ({ page }, testInfo) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Ancienne', ['日', '本']);
  await semerCartesIntroduites(page, ['日']);
  await ouvrirSauvegarde(page);
  const chemin = testInfo.outputPath('sauvegarde.json');
  await fichierSauvegarde(page, chemin);
  // État différent de la sauvegarde.
  await page.getByRole('link', { name: 'Retour' }).click();
  await creerSelection(page, 'Récente', ['映']);
  await expect(lignes(page, 'Ancienne')).toBeVisible();
  await expect(lignes(page, 'Récente')).toBeVisible();

  await ouvrirSauvegarde(page);
  await choisirFichier(page, chemin);
  await expect(page.getByTestId('confirmation-restauration')).toContainText('remplace toutes les données');
  await expect(page.getByTestId('confirmation-restauration')).toContainText('1 sélection');
  await expect(page.getByTestId('confirmation-restauration')).toContainText('3 cartes');
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByTestId('confirmation-restauration')).toBeHidden();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(lignes(page, 'Ancienne')).toBeVisible();
  await expect(lignes(page, 'Récente')).toBeVisible();

  await ouvrirSauvegarde(page);
  await choisirFichier(page, chemin);
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page.getByRole('status')).toContainText('1 sélection');
  await expect(page.getByRole('status')).toContainText('3 cartes');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(lignes(page, 'Ancienne')).toBeVisible();
  await expect(lignes(page, 'Récente')).toHaveCount(0);
});

test('« Restaurer » un fichier quelconque : message clair, données intactes', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ouvrirSauvegarde(page);
  const envoyer = (contenu: string) =>
    page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(contenu) });

  await envoyer('{"bonjour": 1}');
  await expect(page.getByRole('alert')).toContainText("Ce fichier n'est pas une sauvegarde de l'app");
  await expect(page.getByTestId('confirmation-restauration')).toBeHidden();
  await envoyer('{pas du json');
  await expect(page.getByRole('alert')).toContainText('abîmé');
  await envoyer(JSON.stringify({ app: 'app-kanji', formatVersion: 99, selections: [], states: [], log: [] }));
  await expect(page.getByRole('alert')).toContainText('version plus récente');

  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(lignes(page, 'Cours')).toBeVisible();
});

test('« Restaurer » refuse un fichier de plus de 20 Mo sans le lire', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirSauvegarde(page);
  await page.locator('input[type=file]').setInputFiles({
    name: 'gros.json', mimeType: 'application/json', buffer: Buffer.alloc(21 * 1024 * 1024, 32),
  });
  await expect(page.getByRole('alert')).toContainText('trop volumineux');
  await expect(page.getByTestId('confirmation-restauration')).toBeHidden();
});

test('à propos : sources et licences', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await page.getByRole('link', { name: 'À propos' }).click();
  await expect(page.getByRole('heading', { name: 'À propos' })).toBeVisible();
  const main = page.getByRole('main');
  for (const texte of [
    'KANJIDIC2', 'EDRDG', 'CC BY-SA 4.0', 'traductions françaises comprises', 'filtrées', 'complétées et', 'kanji-data',
    'open-anki-jlpt-decks', 'Jonathan Waller', 'CC BY', 'Copyright (c) 2019 David Gouveia',
    'Copyright (c) 2020 Jamie Sinclair', 'animCJK', 'hanzi-writer-data-jp', 'Arphic Public License', 'Lesser General Public License',
    'Klee One', 'Shippori Mincho', 'Zen Kurenaido', 'Zen Maru Gothic', 'Yuji Syuku', 'SIL Open Font License',
  ]) {
    await expect(main).toContainText(texte);
  }
  // Versions exactes des sources (content/sources.lock.json).
  await expect(main).toContainText('00fd707');
  await expect(main).toContainText('1ad6673');
  await expect(main).toContainText('0.0.1');
  // Liens externes : hors de l'app, cible tactile suffisante, aucun chargement automatique.
  // Bibliothèques incluses dans l'app et leurs licences.
  const bibliotheques = page.getByTestId('bibliotheques');
  for (const texte of ['React', 'Dexie.js', 'Apache-2.0', 'ts-fsrs', 'Hanzi Writer', 'Workbox', 'MIT', 'Meta Platforms', 'David Fahlander']) {
    await expect(bibliotheques).toContainText(texte);
  }
  await expect(main).toContainText('Les données ont été modifiées : pour chaque kanji chargé');
  // Textes de licence fournis avec l'app : liens locaux, ouverts dans l'app, cible tactile suffisante.
  const locaux = main.locator('a[href^="/kanji-app/licences/"]');
  expect(await locaux.count()).toBe(5);
  for (const lien of await locaux.all()) {
    await expect(lien).not.toHaveAttribute('target', /.+/);
    expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const reponse = await page.request.get(new URL((await lien.getAttribute('href'))!, page.url()).href);
    expect(reponse.status()).toBe(200);
  }
  await expect(main.locator('a[href*="raw.githubusercontent.com"]')).toHaveCount(0);
  const liens = main.locator('a[href^="http"]');
  expect(await liens.count()).toBeGreaterThanOrEqual(9);
  for (const lien of await liens.all()) {
    await expect(lien).toHaveAttribute('target', '_blank');
    await expect(lien).toHaveAttribute('rel', /noopener/);
    expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByRole('link', { name: 'Licence de l’EDRDG' })).toHaveAttribute('href', 'https://www.edrdg.org/edrdg/licence.html');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
});

test('aide à l’installation : étapes iPhone et Android, masquée si l’app est installée', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  const aide = page.getByTestId('aide-installation');
  await expect(aide).toContainText('Safari');
  await expect(aide).toContainText('Sur l’écran d’accueil');
  await expect(aide).toContainText('Chrome');
  await expect(aide).toContainText('Installer l’application');
});

test('aide à l’installation masquée en mode standalone (matchMedia)', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = window.matchMedia.bind(window);
    window.matchMedia = (q: string) =>
      q.includes('display-mode: standalone') ? ({ ...orig(q), matches: true, media: q }) as MediaQueryList : orig(q);
  });
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await expect(page.getByTestId('aide-installation')).toBeHidden();
  await expect(page.getByLabel('Nouvelles cartes par jour')).toBeVisible();
});

for (const mode of ['fullscreen', 'minimal-ui']) {
  test(`aide à l’installation masquée en mode ${mode}`, async ({ page }) => {
    await page.addInitScript((m) => {
      const orig = window.matchMedia.bind(window);
      window.matchMedia = (q: string) =>
        q.includes(`display-mode: ${m}`) ? ({ ...orig(q), matches: true, media: q }) as MediaQueryList : orig(q);
    }, mode);
    await ouvrirAccueil(page);
    await ouvrirReglages(page);
    await expect(page.getByLabel('Nouvelles cartes par jour')).toBeVisible();
    await expect(page.getByTestId('aide-installation')).toBeHidden();
  });
}

test('aide à l’installation masquée en mode standalone (navigator.standalone, iOS)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
  });
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await expect(page.getByTestId('aide-installation')).toBeHidden();
});

test('accueil dans le navigateur : encadré d’installation discret, masquable pour la visite en cours', async ({ page }) => {
  await ouvrirAccueil(page);
  const encadre = page.getByTestId('encadre-installation');
  await expect(encadre).toContainText('Installe l’app sur l’écran d’accueil');
  await expect(encadre).toContainText('effacées');
  await expect(encadre).toContainText('ne suivront pas dans l’app installée');
  // Étapes repliées, dépliées sur demande.
  const etape = encadre.getByText('touche « Sur l’écran d’accueil »');
  await expect(etape).toBeHidden();
  await encadre.getByText('Comment faire').click();
  await expect(etape).toBeVisible();
  await expect(encadre).toContainText('Installer l’application');

  await encadre.getByRole('button', { name: 'Masquer' }).click();
  await expect(encadre).toBeHidden();
  // Masqué pour la visite : il ne revient pas en passant par un autre écran…
  await ouvrirReglages(page);
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(encadre).toBeHidden();
  // … mais revient au prochain lancement.
  await page.reload();
  await expect(encadre).toBeVisible();
});

test('accueil de l’app installée (standalone) : pas d’encadré d’installation', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = window.matchMedia.bind(window);
    window.matchMedia = (q: string) =>
      q.includes('display-mode: standalone') ? ({ ...orig(q), matches: true, media: q }) as MediaQueryList : orig(q);
  });
  await ouvrirAccueil(page);
  await expect(page.getByRole('link', { name: 'Nouvelle sélection' })).toBeVisible();
  await expect(page.getByTestId('encadre-installation')).toHaveCount(0);
});

test('accueil de l’app installée sur iPhone (navigator.standalone) : pas d’encadré d’installation', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
  });
  await ouvrirAccueil(page);
  await expect(page.getByRole('link', { name: 'Nouvelle sélection' })).toBeVisible();
  await expect(page.getByTestId('encadre-installation')).toHaveCount(0);
});

/** Compte les appels à navigator.storage.persist() de la page (remis à zéro à chaque chargement). */
async function suivrePersist(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __persist: number };
    w.__persist = 0;
    Object.defineProperty(navigator.storage, 'persist', {
      configurable: true,
      value: async () => {
        w.__persist++;
        return true;
      },
    });
  });
}
const appelsPersist = (page: Page) => page.evaluate(() => (window as unknown as { __persist: number }).__persist);

test('stockage persistant : demandé à chaque démarrage dès qu’il y a des données, pas sur une app vide', async ({ page }) => {
  await suivrePersist(page);
  await ouvrirAccueil(page);
  await expect(page.getByTestId('ligne-tout')).toBeVisible();
  expect(await appelsPersist(page)).toBe(0);
  await creerSelection(page, 'Cours', ['日']);
  await expect.poll(() => appelsPersist(page)).toBeGreaterThanOrEqual(1);
  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: 'Cours' })).toBeVisible();
  await expect.poll(() => appelsPersist(page)).toBe(1);
  await page.reload();
  await expect.poll(() => appelsPersist(page)).toBe(1);
});

test('stockage persistant : demandé après une restauration', async ({ page }, testInfo) => {
  await suivrePersist(page);
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ouvrirSauvegarde(page);
  const chemin = testInfo.outputPath('sauvegarde.json');
  await fichierSauvegarde(page, chemin);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sauvegarde' })).toBeVisible();
  const avant = await appelsPersist(page);
  await choisirFichier(page, chemin);
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée');
  await expect.poll(() => appelsPersist(page)).toBe(avant + 1);
});

test('« Restaurer » accepte aussi un fichier texte (.txt, contenu collé après « Copier le contenu »)', async ({ page }, testInfo) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ouvrirSauvegarde(page);
  const accept = (await page.locator('input[type=file]').getAttribute('accept'))!.split(',');
  expect(accept).toEqual(expect.arrayContaining(['.json', 'application/json', '.txt', 'text/plain']));
  const chemin = testInfo.outputPath('sauvegarde.json');
  await fichierSauvegarde(page, chemin);
  await page.locator('input[type=file]').setInputFiles({ name: 'app-kanji.txt', mimeType: 'text/plain', buffer: readFileSync(chemin) });
  await expect(page.getByTestId('confirmation-restauration')).toContainText('1 sélection');
});
