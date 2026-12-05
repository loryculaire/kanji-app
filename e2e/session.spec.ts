import { test, expect, type Page } from '@playwright/test';
import { creerSelection, ouvrirAccueil, semerCartesIntroduites } from './helpers/app';

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  // Un lundi, 10 h, heure locale : loin du changement de journée de 4 h.
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const ligne = (page: Page, nom: string) => page.getByRole('listitem').filter({ hasText: nom });

/** Depuis l'accueil : ouvre le lanceur de la ligne, choisit l'exercice, lance la séance (ou la révision libre). */
async function lancer(page: Page, nom: string, exercice: string, libre = false): Promise<void> {
  await ligne(page, nom).getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: nom })).toBeVisible();
  await page.getByRole('radio', { name: exercice, exact: true }).check();
  await page.getByRole('button', { name: libre ? 'Réviser quand même' : 'Commencer' }).click();
}

const recto = (page: Page) => page.getByTestId('recto');
const verso = (page: Page) => page.getByTestId('verso');

async function repondre(page: Page, bouton: 'À revoir' | 'Difficile' | 'Correct' | 'Facile'): Promise<void> {
  await page.getByRole('button', { name: 'Montrer' }).click();
  await page.getByRole('button', { name: bouton }).click();
}

async function lireEtat(page: Page, cardId: string) {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const row = await new Promise<{ exposures: number; introducedOn: string | null; fsrs: { due: Date } } | undefined>(
      (res, rej) => {
        const r = db.transaction('states').objectStore('states').get(id);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      },
    );
    db.close();
    return row && { exposures: row.exposures, introducedOn: row.introducedOn, due: new Date(row.fsrs.due).toISOString() };
  }, cardId);
}

test('lanceur : les six choix d’exercice', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ligne(page, 'Cours').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'Cours' })).toBeVisible();
  const choix = page.getByRole('radio');
  await expect(choix).toHaveCount(6);
  for (const nom of ['Lecture', 'Rappel', 'Écriture', 'Kanji → kana', 'Kana → kanji', 'Tous mélangés']) {
    await expect(page.getByRole('radio', { name: nom, exact: true })).toBeVisible();
  }
  await expect(page.getByRole('radio', { name: 'Tous mélangés', exact: true })).toBeChecked();
  const box = await page.getByRole('button', { name: 'Commencer' }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

test('carte de lecture 日 : recto seul, « Montrer » révèle sens et lectures, boutons avec délais', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await lancer(page, 'Cours', 'Lecture');
  await expect(recto(page)).toHaveText('日');
  await expect(page.getByText('jour', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Correct' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Montrer' }).click();
  await expect(verso(page)).toContainText('jour');
  await expect(verso(page)).toContainText('soleil');
  await expect(verso(page)).toContainText('ニチ');
  await expect(verso(page)).toContainText('ひ');
  await expect(verso(page)).toContainText('seul : にち');

  await expect(page.getByRole('button', { name: 'À revoir 1 min' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Correct 10 min' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Difficile \d/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Facile \d/ })).toBeVisible();
  for (const b of await page.getByTestId('notes').getByRole('button').all()) {
    expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('« À revoir » fait revenir la carte, deux « Correct » l’acquièrent ; fin de séance ; due le lendemain', async ({
  page,
}) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await lancer(page, 'Cours', 'Lecture');

  await expect(recto(page)).toHaveText('日');
  await repondre(page, 'À revoir');
  await expect(recto(page)).toHaveText('日');
  await repondre(page, 'Correct');
  await expect(recto(page)).toHaveText('日');
  await repondre(page, 'Correct');

  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réviser quand même' })).toBeVisible();
  await expect(recto(page)).toHaveCount(0);

  await page.getByRole('link', { name: 'Accueil' }).click();
  await expect(ligne(page, 'Cours')).toContainText('0 dues · 0 nouv.');

  await page.clock.setSystemTime(new Date(2026, 2, 3, 10, 30, 0));
  await page.reload();
  // La lecture est due ; l'écriture de 日 devient introductible ce nouveau jour.
  await expect(ligne(page, 'Cours')).toContainText('1 dues · 1 nouv.');
  await lancer(page, 'Cours', 'Lecture');
  await expect(recto(page)).toHaveText('日');
});

test('quota : 20 nouvelles par jour, partagé entre « Tout » et une sélection', async ({ page }) => {
  test.setTimeout(90_000);
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('N5');
  await page.getByRole('group', { name: 'N5' }).getByRole('button', { name: 'Tout cocher' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(ligne(page, 'N5')).toContainText('0 dues · 20 nouv.');

  await lancer(page, 'Tout', 'Lecture');
  for (let i = 0; i < 15; i++) {
    await expect(page.getByRole('button', { name: 'Montrer' })).toBeVisible();
    await repondre(page, 'Facile');
  }
  await page.getByRole('link', { name: 'Arrêter' }).click();
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 5 nouv.');
  await expect(ligne(page, 'N5')).toContainText('0 dues · 5 nouv.');

  await lancer(page, 'N5', 'Lecture');
  for (let i = 0; i < 5; i++) {
    await expect(page.getByRole('button', { name: 'Montrer' })).toBeVisible();
    await repondre(page, 'Facile');
  }
  // La 21e nouvelle carte n'est pas servie.
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible();
  await page.getByRole('link', { name: 'Accueil' }).click();
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 0 nouv.');
  await expect(ligne(page, 'N5')).toContainText('0 dues · 0 nouv.');
});

test('révision libre : la date de révision ne change pas, l’exposition augmente', async ({ page }) => {
  await ouvrirAccueil(page);
  await semerCartesIntroduites(page, ['日']);
  await creerSelection(page, 'Cours', ['日']);
  const avant = await lireEtat(page, '日#lecture');

  await ligne(page, 'Cours').getByRole('link').first().click();
  await page.getByRole('radio', { name: 'Lecture', exact: true }).check();
  await expect(page.getByText('Rien à réviser pour l’instant.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Commencer' })).toBeDisabled();
  await page.getByRole('button', { name: 'Réviser quand même' }).click();

  await expect(recto(page)).toHaveText('日');
  await page.getByRole('button', { name: 'Montrer' }).click();
  // Hors calendrier : les boutons ne portent pas de délai.
  await expect(page.getByRole('button', { name: 'Correct', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'À revoir', exact: true }).click();
  // « À revoir » : la carte revient dans la même séance libre.
  await expect(recto(page)).toHaveText('日');
  await repondre(page, 'Correct');
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible();

  const apres = await lireEtat(page, '日#lecture');
  expect(apres!.due).toBe(avant!.due);
  expect(apres!.introducedOn).toBe(avant!.introducedOn);
  expect(apres!.exposures).toBe(avant!.exposures + 2);
});

test('révision libre « Tous mélangés » : chaque carte du kanji est servie une fois', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await lancer(page, 'Cours', 'Tous mélangés', true);
  const saisie = page.getByRole('textbox', { name: 'Lecture en kana' });
  const montrer = page.getByRole('button', { name: 'Montrer', exact: true });
  const jeNeSaisPas = page.getByRole('button', { name: 'Je ne sais pas' });
  let saisies = 0;
  let traces = 0;
  for (let i = 0; i < 3; i++) {
    // Carte à auto-évaluation (« Montrer »), à saisie (« Kanji → kana ») ou de tracé (« Écriture »).
    await expect(saisie.or(montrer).or(jeNeSaisPas)).toBeVisible();
    if (await saisie.isVisible()) {
      saisies++;
      await saisie.fill('にち');
      await page.getByRole('button', { name: 'Valider' }).click();
      await page.getByRole('button', { name: 'Correct' }).click();
    } else if (await jeNeSaisPas.isVisible()) {
      traces++;
      await jeNeSaisPas.click();
      await page.getByRole('button', { name: 'Correct' }).click();
    } else {
      await repondre(page, 'Correct');
    }
  }
  // Exactement une carte « Kanji → kana » et une carte « Écriture » parmi les trois.
  expect(saisies).toBe(1);
  expect(traces).toBe(1);
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible();
  for (const e of ['lecture', 'ecriture', 'kanji-kana']) {
    const s = await lireEtat(page, `日#${e}`);
    expect(s!.exposures).toBe(1);
    expect(s!.introducedOn).toBeNull();
  }
});

test('rappel : recto = sens français, verso = le mot et sa décomposition', async ({ page }) => {
  await ouvrirAccueil(page);
  await semerCartesIntroduites(page, ['映', '画']);
  await creerSelection(page, 'Cinéma', ['映', '画']);
  await lancer(page, 'Cinéma', 'Rappel');

  await expect(recto(page)).toHaveText('film, cinéma');
  await expect(page.getByText('映画')).toHaveCount(0);
  await page.getByRole('button', { name: 'Montrer' }).click();
  await expect(verso(page)).toContainText('映画');
  await expect(verso(page)).toContainText('えいが');
  // Décomposition : chaque kanji suivi de son premier sens dans le contenu.
  await expect(page.getByTestId('decomposition')).toHaveText('映 projeter + 画 image');
});

test('séance interrompue : après rechargement, les réponses données sont conservées', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '映', '画']);
  await lancer(page, 'Cours', 'Lecture');
  await expect(recto(page)).toHaveText('日');
  await repondre(page, 'Facile');
  await expect(recto(page)).not.toHaveText('日');

  await page.reload();
  await expect(recto(page)).toBeVisible();
  await expect(recto(page)).not.toHaveText('日');
  const s = await lireEtat(page, '日#lecture');
  expect(s!.exposures).toBe(1);
  expect(s!.introducedOn).toBe('2026-03-02');
});

async function lignesJournal(page: Page, cardId: string): Promise<number> {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const n = await new Promise<number>((res, rej) => {
      const r = db.transaction('log').objectStore('log').index('cardId').count(id);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return n;
  }, cardId);
}

test('double appui sur une note : une seule réponse enregistrée, la carte suivante intacte', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '映', '画']);
  await lancer(page, 'Cours', 'Lecture');
  await expect(recto(page)).toHaveText('日');
  await page.getByRole('button', { name: 'Montrer' }).click();

  // Second appui au pire moment : l'écriture est finie, React n'a pas encore rendu la carte suivante.
  await page.evaluate(() => {
    const w = window as unknown as { secondAppui?: 'fait' | 'bouton absent' };
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args: Parameters<typeof add>) {
      const req = add.apply(this, args);
      if (this.name === 'log' && w.secondAppui === undefined) {
        // Le rendu React est une tâche ; une longue chaîne de microtâches passe après la fin de
        // l'enregistrement (promesses de Dexie) mais avant ce rendu.
        this.transaction.addEventListener('complete', () => {
          let p = Promise.resolve();
          for (let i = 0; i < 200; i++) p = p.then(() => undefined);
          void p.then(() => {
            const b = document.querySelector<HTMLButtonElement>('button[aria-label^="Correct"]');
            w.secondAppui = b ? 'fait' : 'bouton absent';
            b?.click();
          });
        });
      }
      return req;
    };
  });
  await page.getByRole('button', { name: 'Correct' }).click();
  await expect(recto(page)).toHaveText('映');
  expect(await page.evaluate(() => (window as unknown as { secondAppui?: string }).secondAppui)).toBe('fait');

  expect(await lignesJournal(page, '日#lecture')).toBe(1);
  expect((await lireEtat(page, '日#lecture'))!.exposures).toBe(1);
  expect(await lireEtat(page, '映#lecture')).toBeUndefined();
  expect(await lignesJournal(page, '映#lecture')).toBe(0);
});

test('double clic sur « Correct » : une seule ligne de journal', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '映', '画']);
  await lancer(page, 'Cours', 'Lecture');
  await page.getByRole('button', { name: 'Montrer' }).click();
  await page.getByRole('button', { name: 'Correct' }).dblclick();
  await expect(recto(page)).toHaveText('映');
  expect(await lignesJournal(page, '日#lecture')).toBe(1);
  expect(await lireEtat(page, '映#lecture')).toBeUndefined();
});

test('périmètre vide : exercice signalé inactif, pas de relance d’une séance vide', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ligne(page, 'Cours').getByRole('link').first().click();
  const rappel = page.getByRole('radio', { name: 'Rappel', exact: true });
  await expect(rappel).toBeDisabled();
  await expect(page.locator('label.ex-choice', { has: rappel })).toContainText('vide');
  await expect(page.getByRole('radio', { name: 'Lecture', exact: true })).toBeEnabled();

  const id = /#lancer-(.+)$/.exec(page.url())![1];
  for (const mode of ['seance', 'libre']) {
    await page.goto(`./#${mode}/${id}/rappel`);
    await expect(page.getByRole('heading', { name: 'Rien à réviser' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Réviser quand même' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Accueil' })).toBeVisible();
  }
});

test('lanceur, sélection neuve : « Rappel » et « Kana → kanji » expliquent qu’il faut d’abord voir les kanji', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['映', '画']);
  await ligne(page, 'Cours').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'Cours' })).toBeVisible();
  const explication = page.getByTestId('explication-vide');
  await expect(page.locator('p.count')).toHaveText('0 dues · 2 nouv.');
  await expect(explication).toHaveCount(0);
  for (const ex of ['Rappel', 'Kana → kanji']) {
    await page.getByRole('radio', { name: ex, exact: true }).check();
    await expect(page.getByText('Rien à réviser pour l’instant.')).toBeVisible();
    await expect(explication).toContainText('Les mots arrivent une fois tous leurs kanji vus');
    await expect(explication).toContainText('« Réviser quand même »');
    await expect(page.getByRole('button', { name: 'Commencer' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Réviser quand même' })).toBeEnabled();
  }
  await page.getByRole('radio', { name: 'Lecture', exact: true }).check();
  await expect(explication).toHaveCount(0);
});
