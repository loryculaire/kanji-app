// Stockage refusé (navigation privée, réglages du navigateur, téléphone plein) ou erreur de rendu
// inattendue : un écran en français explique quoi faire ; jamais de page blanche.
import { test, expect, type Page } from '@playwright/test';
import { ouvrirAccueil } from './helpers/app';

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
  // Sélection abîmée en base : la liste des kanji n'est pas un tableau.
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
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Un problème est survenu' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('ne sont pas perdues');
  for (const nom of ['Recharger', 'Revenir à l’accueil']) {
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
