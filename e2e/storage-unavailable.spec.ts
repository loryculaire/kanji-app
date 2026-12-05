// Stockage refusé (navigation privée, réglages du navigateur, téléphone plein) ou erreur de rendu
// inattendue : un écran en français explique quoi faire ; jamais de page blanche.
import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { creerSelection, journal, lancerSeance, ouvrirAccueil } from './helpers/app';

const PANNES: Record<string, () => void> = {
  'IndexedDB absent': () => {
    Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => undefined });
  },
  'ouverture refusée (SecurityError)': () => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('refusé', 'SecurityError');
    };
  },
  'ouverture en échec (InvalidStateError, navigation privée)': () => {
    IDBFactory.prototype.open = function () {
      const req = { error: new DOMException('privé', 'InvalidStateError') } as unknown as IDBOpenDBRequest;
      setTimeout(() => {
        const ev = Object.assign(new Event('error'), {});
        Object.defineProperty(ev, 'target', { value: req });
        req.onerror?.call(req, ev);
      }, 0);
      return req;
    };
  },
};

/** Sélection abîmée en base : la liste des kanji n'est pas un tableau (l'accueil plante au rendu). */
async function abimerUneSelection(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('selections', 'readwrite');
    tx.objectStore('selections').put({ id: 'abimee', name: 'Abîmée', kanji: 42 });
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
}

async function verifierEcranStockage(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Stockage indisponible' })).toBeVisible();
  const main = page.getByRole('main');
  await expect(main).toContainText('navigation privée');
  await expect(main).toContainText('Safari');
  await expect(main).toContainText('Chrome');
  await expect(main).toContainText('place');
  const bouton = page.getByRole('button', { name: 'Recharger' });
  await expect(bouton).toBeVisible();
  expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toHaveCount(0);
}

for (const [nom, panne] of Object.entries(PANNES)) {
  test(`stockage indisponible (${nom}) : écran d’explication, pas de page blanche`, async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.addInitScript(panne);
    await page.goto('./');
    await verifierEcranStockage(page);
    expect(erreurs).toEqual([]);
  });
}

test('téléphone plein (QuotaExceededError à l’ouverture) : l’écran le dit', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('plein', 'QuotaExceededError');
    };
  });
  await page.goto('./');
  await verifierEcranStockage(page);
  await expect(page.getByRole('main')).toContainText('plus de place');
});

test('erreur de rendu inattendue : écran de secours, données conservées, retour possible', async ({ page }) => {
  await ouvrirAccueil(page);
  await abimerUneSelection(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Un problème est survenu' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('ne sont pas perdues');
  for (const nom of ['Sauvegarder mes données', 'Recharger', 'Revenir à l’accueil']) {
    const b = page.getByRole('button', { name: nom });
    await expect(b).toBeVisible();
    expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  // Les données n'ont pas été touchées par l'écran de secours.
  const n = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const c = await new Promise<number>((res, rej) => {
      const r = db.transaction('selections').objectStore('selections').count();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return c;
  });
  expect(n).toBe(1);
});

test('écran de secours : « Sauvegarder mes données » remet un fichier de sauvegarde lu directement dans la base', async ({
  page,
}) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await abimerUneSelection(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Un problème est survenu' })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder mes données' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^app-kanji-\d{4}-\d{2}-\d{2}\.json$/);
  const fichier = JSON.parse(readFileSync((await download.path())!, 'utf8'));
  expect(fichier.app).toBe('app-kanji');
  expect(fichier.selections.map((x: { name: string }) => x.name).sort()).toEqual(['Abîmée', 'Cours']);
  // Téléchargé : l'app ne sait pas si le fichier est enregistré, elle le demande.
  await expect(page.getByTestId('question-fichier')).toContainText('Le fichier est-il bien enregistré ?');
  expect(await derniereSauvegarde(page)).toBeNull();
  await page.getByRole('button', { name: 'Oui, je l’ai' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde enregistrée');
  await expect.poll(() => derniereSauvegarde(page)).not.toBeNull();
});

test('écran de secours : « Non » après le téléchargement ne marque rien et propose « Copier le contenu »', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __copie: string };
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (t: string) => void (w.__copie = t) },
    });
  });
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await abimerUneSelection(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Un problème est survenu' })).toBeVisible();
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sauvegarder mes données' }).click()]);
  await page.getByRole('button', { name: 'Non', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('pas faite');
  await page.getByRole('button', { name: 'Copier le contenu' }).click();
  await expect(page.getByRole('status')).toContainText('Contenu copié');
  const copie = await page.evaluate(() => (window as unknown as { __copie: string }).__copie);
  expect(JSON.parse(copie).app).toBe('app-kanji');
  expect(await derniereSauvegarde(page)).toBeNull();
});

test('écran de secours : partage abouti, sauvegarde marquée sans question', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => undefined });
  });
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await abimerUneSelection(page);
  await page.reload();
  await page.getByRole('button', { name: 'Sauvegarder mes données' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde remise');
  await expect(page.getByTestId('question-fichier')).toHaveCount(0);
  await expect.poll(() => derniereSauvegarde(page)).not.toBeNull();
});

/** Date de dernière sauvegarde en base (null : jamais). */
async function derniereSauvegarde(page: Page): Promise<number | null> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const row = await new Promise<{ value: number } | undefined>((res, rej) => {
      const r = db.transaction('kv').objectStore('kv').get('lastBackupAt');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return row?.value ?? null;
  });
}

test('base qui ne répond jamais (ouverture bloquée) : après un délai, écran d’explication et « Recharger »', async ({
  page,
}) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
  });
  await page.clock.install();
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await page.clock.runFor(11_000);
  await expect(page.getByRole('heading', { name: 'Stockage indisponible' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('ne répond pas');
  await expect(page.getByRole('button', { name: 'Recharger' })).toBeVisible();
});

test('relecture impossible après le démarrage : l’enregistrement n’est pas présenté comme réussi, message visible', async ({
  page,
}) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Cours');
  await page.getByRole('checkbox', { name: '日', exact: true }).check();
  // L'écriture de la sélection réussit (une seule lecture avant elle), puis la relecture de la base échoue.
  await page.evaluate(() => {
    const getAll = IDBObjectStore.prototype.getAll;
    let appels = 0;
    IDBObjectStore.prototype.getAll = function (...args: Parameters<typeof getAll>) {
      if (++appels > 1) throw new DOMException('lecture impossible', 'UnknownError');
      return getAll.apply(this, args);
    };
  });
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Nouvelle sélection' })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'n’a pas pu être enregistrée' })).toBeVisible();
  await expect(page.getByTestId('alerte-donnees')).toContainText('n’ont pas pu être relues');
  // La saisie est conservée : on peut réessayer.
  await expect(page.getByLabel('Nom', { exact: true })).toHaveValue('Cours');
});

test('téléphone plein pendant une séance : le message dit que la place manque', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await lancerSeance(page, 'Cours', 'Lecture');
  await page.getByRole('button', { name: 'Montrer', exact: true }).click();
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('plein', 'QuotaExceededError');
    };
  });
  await page.getByTestId('notes').getByRole('button', { name: /^Correct/ }).click();
  await expect(page.getByRole('alert')).toContainText('plus de place');
  expect(await journal(page)).toEqual([]);
});

test('module principal impossible à charger : texte de chargement, puis quoi faire, jamais de page blanche', async ({
  page,
}) => {
  await page.route(/\/assets\/index-[\w-]+\.js$/, (route) => route.abort());
  await page.clock.install();
  await page.goto('./');
  await expect(page.getByText('Chargement…')).toBeVisible();
  await expect(page.getByTestId('aide-demarrage')).toBeHidden();
  await page.clock.runFor(9_000);
  await expect(page.getByTestId('aide-demarrage')).toBeVisible();
  await expect(page.getByTestId('aide-demarrage')).toContainText('recharge');
});

test('au montage, React remplace le texte de chargement', async ({ page }) => {
  await ouvrirAccueil(page);
  await expect(page.getByText('Chargement…')).toHaveCount(0);
  await expect(page.getByTestId('aide-demarrage')).toHaveCount(0);
});
