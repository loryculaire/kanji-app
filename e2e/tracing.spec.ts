import { test, expect, type Page } from '@playwright/test';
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
  await page.goto('./#lab');
  await expect(page.getByRole('heading', { name: 'Labo de tracé' })).toBeVisible();
  await expect(etat(page)).toHaveText('Trait 1 / 4');
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const etat = (page: Page) => page.getByTestId('etat-trace');
const resultat = (page: Page) => page.getByTestId('resultat');

test('correction en direct : un tracé juste termine le kanji sans erreur', async ({ page }) => {
  for (const m of NICHI) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 0 erreur, indice non utilisé, note proposée : Correct');
});

test('un trait faux compte une erreur et le trait juste passe ensuite', async ({ page }) => {
  await drawStroke(page, NICHI[2]);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 1 erreur');
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4 · 1 erreur');
  for (const m of NICHI.slice(1)) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 1 erreur, indice non utilisé, note proposée : Difficile');
});

test('indice automatique après 3 erreurs sur le même trait', async ({ page }) => {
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

test('geste annulé par le système : le trait suivant est accepté', async ({ page }) => {
  await cancelMidStroke(page);
  await drawStroke(page, NICHI[0]);
  await expect(page.getByText('Trait 2 / 4')).toBeVisible();
  await expect(etat(page)).toHaveText('Trait 2 / 4');
});

test('doigt qui sort de la zone puis revient : le trait suivant est accepté', async ({ page }) => {
  const inside = await zonePoint(page, 0.9, 0.9);
  const below = await zonePoint(page, 0.9, 1.25);
  const back = await zonePoint(page, 0.8, 0.85);
  await touchPath(page, [inside, below, back]);
  await touchPath(page, [back, below]);
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toContainText('Trait 2 / 4');
});

test('mise en arrière-plan en plein trait : le trait suivant est accepté', async ({ page }) => {
  await touchPath(page, [await zonePoint(page, 0.85, 0.15), await zonePoint(page, 0.6, 0.4)], 'none');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await touch(page, 'touchEnd');
  await drawStroke(page, NICHI[0]);
  // Le trait interrompu est abandonné : il ne compte pas comme une erreur.
  await expect(etat(page)).toHaveText('Trait 2 / 4');
});

test('tracer verticalement ne fait pas défiler la page', async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 60));
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(0);
  await drawStroke(page, NICHI[0]);
  await touchPath(page, [await zonePoint(page, 0.5, 0.9), await zonePoint(page, 0.5, 0.1)]);
  await touchPath(page, [await zonePoint(page, 0.5, 0.1), await zonePoint(page, 0.5, 0.9)]);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await expect(etat(page)).toContainText('Trait 2 / 4');
});

test('Recommencer remet à zéro à tout moment, même en plein trait', async ({ page }) => {
  await drawStroke(page, NICHI[2]);
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4 · 1 erreur');
  // Un doigt trace encore quand on touche « Recommencer ».
  await touchPath(page, [await zonePoint(page, 0.3, 0.3), await zonePoint(page, 0.6, 0.3)], 'none');
  await page.getByRole('button', { name: 'Recommencer' }).click();
  await touch(page, 'touchEnd');
  await expect(etat(page)).toHaveText('Trait 1 / 4');
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4');
});

test('tracé libre : annuler, effacer, valider, puis comparaison côte à côte et superposée', async ({ page }) => {
  await page.getByRole('button', { name: 'Tracé libre' }).tap();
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

test('mot de deux kanji : 映 puis 画, indicateur de progression', async ({ page }) => {
  await page.getByRole('button', { name: '映画', exact: true }).tap();
  await expect(page.getByText('Kanji 1 / 2')).toBeVisible();
  await expect(etat(page)).toHaveText('Trait 1 / 9');
  for (const m of EI) await drawStroke(page, m);
  await expect(page.getByText('Kanji 2 / 2')).toBeVisible();
  await expect(etat(page)).toHaveText('Trait 1 / 8');
  for (const m of GA) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 0 erreur, indice non utilisé, note proposée : Correct');
});

test('les instances détruites ne laissent pas d’écouteurs mouseup/touchend sur document', async ({ page }) => {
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
  await page.reload();
  await expect(etat(page)).toHaveText('Trait 1 / 4');
  const count = () => page.evaluate(() => (window as unknown as { endListeners: () => number }).endListeners());
  const initial = await count();
  for (const name of ['本', '食', '映画', '語', '日本語', '日']) {
    await page.getByRole('button', { name, exact: true }).tap();
    await page.getByRole('button', { name: 'Recommencer' }).tap();
  }
  await expect(etat(page)).toHaveText('Trait 1 / 4');
  expect(await count()).toBe(initial);
  // Les écouteurs de l'instance courante fonctionnent toujours.
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4');
});

test('changer la tolérance ou le contour ne remet pas le tracé à zéro', async ({ page }) => {
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4');
  await page.getByTestId('zone-trace').locator('svg').evaluate((s) => s.setAttribute('data-marque', 'x'));
  await page.getByRole('slider').fill('1.6');
  await expect(page.getByText('1,6')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Contour gris du kanji visible' }).tap();
  await expect(etat(page)).toHaveText('Trait 2 / 4');
  await expect(page.getByTestId('zone-trace').locator('svg[data-marque="x"]')).toHaveCount(1);
  await drawStroke(page, NICHI[1]);
  await expect(etat(page)).toHaveText('Trait 3 / 4');
});

test('la tolérance modifiée en cours de kanji s’applique au trait suivant', async ({ page }) => {
  const shifted = NICHI[0].map(([x, y]) => [x + 160, y]);
  await page.getByRole('slider').fill('0.5');
  await drawStroke(page, shifted);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 1 erreur');
  await page.getByRole('slider').fill('2');
  await drawStroke(page, shifted);
  await expect(etat(page)).toHaveText('Trait 2 / 4 · 1 erreur');
});
