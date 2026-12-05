// Robustesse du tracé, sur les vraies cartes d'une séance (voir docs/trace-blocage.md).
import { test, expect, type Page } from '@playwright/test';
import { ouvrirTrace } from './helpers/app';
import { cancelMidStroke, drawStroke, strokeData, touch, touchPath, zonePoint } from './helpers/strokes';

const NICHI = strokeData('日').medians;
const EI = strokeData('映').medians;
const GA = strokeData('画').medians;

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const etat = (page: Page) => page.getByTestId('etat-trace');
const resultat = (page: Page) => page.getByTestId('resultat');

/** Carte « écriture » de 日 en correction en direct, prête à tracer. */
async function ecritureNichi(page: Page) {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await expect(etat(page)).toHaveText('Trait 1 / 4');
}

test('un trait faux compte une erreur et le trait juste passe ensuite', async ({ page }) => {
  await ecritureNichi(page);
  await drawStroke(page, NICHI[2]);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 1 erreur');
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4 · 1 erreur');
  for (const m of NICHI.slice(1)) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 1 erreur · note proposée : Difficile');
});

test('indice automatique après 3 erreurs sur le même trait', async ({ page }) => {
  await ecritureNichi(page);
  // Le surlignage de hanzi-writer est animé puis s'efface : on note s'il apparaît, ne serait-ce qu'un instant.
  await page.getByTestId('zone-trace').evaluate((zone) => {
    const w = window as unknown as { hintSeen: boolean };
    w.hintSeen = false;
    const check = () => {
      for (const p of zone.querySelectorAll<SVGPathElement>('path[stroke="rgba(179,57,47,1)"]')) {
        if (Number(p.style.opacity || 0) > 0) w.hintSeen = true;
      }
    };
    new MutationObserver(check).observe(zone, { subtree: true, attributes: true });
  });
  const hintSeen = () => page.evaluate(() => (window as unknown as { hintSeen: boolean }).hintSeen);
  await drawStroke(page, NICHI[2]);
  await drawStroke(page, NICHI[2]);
  await expect(page.getByText('Indice : trait 1 montré')).toHaveCount(0);
  expect(await hintSeen()).toBe(false);
  await drawStroke(page, NICHI[2]);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 3 erreurs');
  await expect(page.getByText('Indice : trait 1 montré')).toBeVisible();
  await expect.poll(hintSeen).toBe(true);
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4 · 3 erreurs');
});

test('« Montrer le trait suivant » : la note proposée devient « À revoir »', async ({ page }) => {
  await ecritureNichi(page);
  await page.getByRole('button', { name: 'Montrer le trait suivant' }).click();
  await expect(page.getByText('Indice : trait 1 montré')).toBeVisible();
  for (const m of NICHI) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 0 erreur · indice utilisé · note proposée : À revoir');
  await expect(page.getByTestId('notes').getByRole('button', { name: /^À revoir/ })).toHaveClass(/rate-suggested/);
});

test('geste annulé par le système : le trait suivant est accepté', async ({ page }) => {
  await ecritureNichi(page);
  await cancelMidStroke(page);
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4');
});

test('doigt qui sort de la zone puis revient : le trait suivant est accepté', async ({ page }) => {
  await ecritureNichi(page);
  const inside = await zonePoint(page, 0.9, 0.9);
  const below = await zonePoint(page, 0.9, 1.25);
  const back = await zonePoint(page, 0.8, 0.85);
  await touchPath(page, [inside, below, back]);
  await touchPath(page, [back, below]);
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toContainText('Trait 2 / 4');
});

test('mise en arrière-plan en plein trait : le trait suivant est accepté', async ({ page }) => {
  await ecritureNichi(page);
  await touchPath(page, [await zonePoint(page, 0.85, 0.15), await zonePoint(page, 0.6, 0.4)], 'none');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await touch(page, 'touchEnd');
  await drawStroke(page, NICHI[0]);
  // Le trait interrompu est abandonné : il ne compte pas comme une erreur.
  await expect(etat(page)).toHaveText('Trait 2 / 4');
});

test('tracer verticalement ne fait ni défiler ni zoomer la page', async ({ page }) => {
  await ecritureNichi(page);
  // La carte tient sur l'écran : on allonge la page pour qu'un défilement soit possible.
  await page.evaluate(() => {
    document.body.style.paddingBottom = '800px';
    window.scrollTo(0, 60);
  });
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);
  await drawStroke(page, NICHI[0]);
  await touchPath(page, [await zonePoint(page, 0.5, 0.9), await zonePoint(page, 0.5, 0.1)]);
  await touchPath(page, [await zonePoint(page, 0.5, 0.1), await zonePoint(page, 0.5, 0.9)]);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBe(1);
  await expect(etat(page)).toContainText('Trait 2 / 4');
});

test('Recommencer efface le dessin à tout moment, même en plein trait, mais garde les erreurs commises', async ({
  page,
}) => {
  await ecritureNichi(page);
  await drawStroke(page, NICHI[2]);
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4 · 1 erreur');
  // Un doigt trace encore quand on touche « Recommencer ».
  await touchPath(page, [await zonePoint(page, 0.3, 0.3), await zonePoint(page, 0.6, 0.3)], 'none');
  await page.getByRole('button', { name: 'Recommencer' }).click();
  await touch(page, 'touchEnd');
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 1 erreur');
  await drawStroke(page, NICHI[1]);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 2 erreurs');
  await page.getByRole('button', { name: 'Recommencer' }).click();
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 2 erreurs');
  for (const m of NICHI) await drawStroke(page, m);
  // Sans erreur après le dernier « Recommencer », la note proposée tient compte des deux erreurs.
  await expect(resultat(page)).toHaveText('Terminé : 2 erreurs · note proposée : Difficile');
});

test('Recommencer après un indice : la note proposée reste « À revoir »', async ({ page }) => {
  await ecritureNichi(page);
  await page.getByRole('button', { name: 'Montrer le trait suivant' }).click();
  await page.getByRole('button', { name: 'Recommencer' }).click();
  for (const m of NICHI) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 0 erreur · indice utilisé · note proposée : À revoir');
});

test('« Je ne sais pas » en plein trait : modèle montré, aucune erreur de page', async ({ page }) => {
  await ecritureNichi(page);
  await touchPath(page, [await zonePoint(page, 0.3, 0.3), await zonePoint(page, 0.6, 0.3)], 'none');
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await touch(page, 'touchEnd');
  await expect(resultat(page)).toHaveText('Modèle montré · note proposée : À revoir');
  await expect(page.getByTestId('zone-trace')).toHaveCount(0);
});

test('tracé libre : annuler, effacer, geste annulé, valider, puis comparaison côte à côte et superposée', async ({
  page,
}) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture', reglages: { tracingMode: 'free' } });
  await expect(etat(page)).toHaveText('Trace librement, puis valide');
  const line = async (y: number) => touchPath(page, [await zonePoint(page, 0.2, y), await zonePoint(page, 0.8, y)]);
  await line(0.2);
  await line(0.5);
  await line(0.8);
  await expect(etat(page)).toHaveText('3 traits');
  await page.getByRole('button', { name: 'Annuler le trait' }).tap();
  await expect(etat(page)).toHaveText('2 traits');
  await page.getByRole('button', { name: 'Effacer' }).tap();
  await expect(etat(page)).toHaveText('0 trait');
  // Geste interrompu par le système : rien n'est ajouté, et le trait suivant passe.
  await cancelMidStroke(page);
  await expect(etat(page)).toHaveText('0 trait');
  await line(0.3);
  await line(0.7);
  await expect(etat(page)).toHaveText('2 traits');
  await page.getByRole('button', { name: 'Valider' }).tap();

  const comparaison = page.getByTestId('comparaison');
  await expect(comparaison).toHaveAttribute('data-mode', 'side');
  await expect(comparaison.getByText('toi · 2 traits')).toBeVisible();
  await expect(comparaison.getByText('modèle · 4 traits')).toBeVisible();
  const img = comparaison.getByRole('img', { name: 'Ton tracé de 日' });
  await expect(img).toHaveAttribute('src', /^data:image\/png;base64,/);
  expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(comparaison.locator('svg')).toHaveCount(1);

  await page.getByRole('button', { name: 'Superposé' }).tap();
  await expect(comparaison).toHaveAttribute('data-mode', 'over');
  await expect(comparaison.getByText('toi · 2 traits · modèle · 4 traits')).toBeVisible();
  await expect(comparaison.locator('svg')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ordre des traits' }).tap();
  await page.getByRole('button', { name: 'Côte à côte' }).tap();
  await expect(comparaison).toHaveAttribute('data-mode', 'side');
});

test('changement de caractère (映 puis 画) et Recommencer : une seule zone, aucun écouteur mouseup/touchend laissé sur document', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const live = new Set<unknown>();
    const add = Document.prototype.addEventListener;
    const remove = Document.prototype.removeEventListener;
    Document.prototype.addEventListener = function (this: Document, type: string, cb: unknown, opts?: unknown) {
      if (type === 'mouseup' || type === 'touchend') live.add(cb);
      return add.call(this, type, cb as EventListener, opts as AddEventListenerOptions);
    } as typeof add;
    Document.prototype.removeEventListener = function (this: Document, type: string, cb: unknown, opts?: unknown) {
      if (type === 'mouseup' || type === 'touchend') live.delete(cb);
      return remove.call(this, type, cb as EventListener, opts as EventListenerOptions);
    } as typeof remove;
    (window as unknown as { endListeners: () => number }).endListeners = () => live.size;
  });
  await ouvrirTrace(page, { kanji: ['映', '画'], exercice: 'Kana → kanji', mot: '映画|えいが' });
  await expect(etat(page)).toHaveText('Trait 1 / 9');
  const count = () => page.evaluate(() => (window as unknown as { endListeners: () => number }).endListeners());
  const initial = await count();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Recommencer' }).tap();
  await expect(etat(page)).toHaveText('Trait 1 / 9');
  expect(await count()).toBe(initial);

  for (const m of EI) await drawStroke(page, m);
  await expect(page.getByTestId('progression-mot')).toHaveText('Kanji 2/2');
  await expect(etat(page)).toHaveText('Trait 1 / 8');
  await expect(page.getByTestId('zone-trace').locator('svg')).toHaveCount(1);
  expect(await count()).toBe(initial);
  // Les écouteurs de la nouvelle instance fonctionnent, y compris après un geste interrompu.
  await cancelMidStroke(page);
  for (const m of GA) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 0 erreur · note proposée : Correct');
  // Plus aucune instance de tracé : ses écouteurs globaux sont retirés.
  await expect.poll(count).toBeLessThan(initial);
});
