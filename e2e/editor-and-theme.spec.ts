import type { CDPSession, Locator, Page } from '@playwright/test';
import { ouvrirAccueil } from './helpers/app';
import { expect, test } from './helpers/test';

const centre = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const cellule = (page: Page, k: string) => page.locator(`[data-k="${k}"]`);

/** Glissement au doigt, par de vrais événements tactiles, en passant par chaque point. */
async function glisser(cdp: CDPSession, points: { x: number; y: number }[], attente = 0): Promise<void> {
  const touch = (type: string, p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: type as 'touchStart',
      touchPoints: p ? [{ x: Math.round(p.x), y: Math.round(p.y) }] : [],
    });
  await touch('touchStart', points[0]);
  if (attente) await new Promise((r) => setTimeout(r, attente));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    for (let s = 1; s <= 6; s++) await touch('touchMove', { x: a.x + ((b.x - a.x) * s) / 6, y: a.y + ((b.y - a.y) * s) / 6 });
  }
  await touch('touchEnd');
}

async function ouvrirLivre(page: Page): Promise<void> {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByRole('tab', { name: 'Kanji Tamago' }).click();
}

test('onglet « Kanji Tamago » : les leçons du manuel, « Tout cocher » sur une leçon', async ({ page }) => {
  await ouvrirLivre(page);
  await expect(page.getByRole('group')).toHaveCount(16);
  const l1 = page.getByRole('group', { name: 'Leçon 1', exact: true });
  await expect(l1.getByRole('checkbox')).toHaveCount(9);
  await l1.getByRole('button', { name: 'Tout cocher' }).click();
  await expect(page.getByText('9 kanji cochés')).toBeVisible();
  // La sélection est commune aux onglets.
  await page.getByRole('tab', { name: 'Niveaux JLPT' }).click();
  await expect(page.getByRole('group', { name: 'N5' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '私', exact: true })).toBeChecked();
  await expect(page.getByText('9 kanji cochés')).toBeVisible();
});

test('glisser le doigt à l’horizontale coche les cases traversées ; reglisser depuis une case cochée décoche', async ({
  page,
}) => {
  await ouvrirLivre(page);
  const cdp = await page.context().newCDPSession(page);
  await cellule(page, '一').scrollIntoViewIfNeeded();
  await glisser(cdp, [await centre(cellule(page, '一')), await centre(cellule(page, '三'))]);
  for (const k of ['一', '二', '三']) await expect(page.getByRole('checkbox', { name: k, exact: true })).toBeChecked();
  await expect(page.getByText('3 kanji cochés')).toBeVisible();

  await glisser(cdp, [await centre(cellule(page, '一')), await centre(cellule(page, '二'))]);
  await expect(page.getByRole('checkbox', { name: '一', exact: true })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: '二', exact: true })).not.toBeChecked();
  await expect(page.getByText('1 kanji cochés')).toBeVisible();
});

test('appui long puis glissement : la sélection suit le doigt d’une ligne à l’autre', async ({ page }) => {
  await ouvrirLivre(page);
  const cdp = await page.context().newCDPSession(page);
  await cellule(page, '一').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const a = await centre(cellule(page, '一'));
  // La case juste en dessous de 一, sur la ligne suivante de la grille.
  const dessous = await page.evaluate(
    ({ x, y }) => {
      const cells = [...document.querySelectorAll<HTMLElement>('[data-k]')];
      const below = cells.find((c) => {
        const r = c.getBoundingClientRect();
        return r.left < x && r.right > x && r.top > y;
      })!;
      return below.dataset.k!;
    },
    a,
  );
  await glisser(cdp, [a, await centre(cellule(page, dessous))], 500);
  await expect(page.getByRole('checkbox', { name: '一', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: dessous, exact: true })).toBeChecked();
});

test('glisser d’abord à la verticale fait défiler la page sans rien cocher', async ({ page }) => {
  await ouvrirLivre(page);
  const cdp = await page.context().newCDPSession(page);
  await cellule(page, '月').scrollIntoViewIfNeeded();
  const a = await centre(cellule(page, '月'));
  const avant = await page.evaluate(() => window.scrollY);
  await glisser(cdp, [a, { x: a.x, y: a.y - 150 }]);
  await expect(page.getByText('0 kanji cochés')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(avant);
});

test('un simple appui coche toujours une seule case', async ({ page }) => {
  await ouvrirLivre(page);
  await cellule(page, '私').tap();
  await expect(page.getByRole('checkbox', { name: '私', exact: true })).toBeChecked();
  await expect(page.getByText('1 kanji cochés')).toBeVisible();
});

test('réglage « Apparence » : le thème sombre s’applique et survit au rechargement', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Réglages' }).click();
  const fond = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await fond()).toBe('rgb(244, 239, 228)');
  await page.getByRole('radio', { name: 'Sombre', exact: true }).check();
  expect(await fond()).toBe('rgb(25, 24, 22)');
  await page.reload();
  expect(await fond()).toBe('rgb(25, 24, 22)');
  await expect(page.getByRole('radio', { name: 'Sombre', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: 'Clair', exact: true }).check();
  expect(await fond()).toBe('rgb(244, 239, 228)');
});

test('réglage « Police des kanji » : la police choisie se charge, s’applique à la liste et survit au rechargement', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('radio', { name: /^Mincho/ })).toBeChecked();
  await page.getByRole('radio', { name: /^Manuel scolaire/ }).check();
  await expect(page.locator('html')).toHaveAttribute('data-kanji-font', 'kyokasho');
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Manuel scolaire/ })).toBeChecked();

  await page.goto('#selection-nouvelle');
  const kanji = page.locator('.kchar').first();
  await expect(kanji).toBeVisible();
  expect(await kanji.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?App Kyokasho/);
  // Le fichier de police fourni avec l'app est bien chargé (pas un repli silencieux sur une police du système).
  await expect.poll(() => page.evaluate(() => document.fonts.check('26px "App Kyokasho"', '日'))).toBe(true);
  expect(
    await page.evaluate(() => [...document.fonts].filter((f) => f.family.includes('App Kyokasho')).map((f) => f.status)),
  ).toEqual(['loaded']);

  // La police arrondie est elle aussi fournie avec l'app et se charge.
  await page.goto('#reglages');
  await page.getByRole('radio', { name: /^Arrondi/ }).check();
  await expect(page.locator('html')).toHaveAttribute('data-kanji-font', 'arrondi');
  await page.goto('#selection-nouvelle');
  await expect(kanji).toBeVisible();
  expect(await kanji.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?App Arrondi/);
  await expect
    .poll(() =>
      page.evaluate(() => [...document.fonts].filter((f) => f.family.includes('App Arrondi')).map((f) => f.status)),
    )
    .toEqual(['loaded']);

  // Chaque autre choix a sa propre pile ; revenir au défaut retire l'attribut.
  await page.goto('#reglages');
  for (const [nom, id] of [['Gothique', 'gothic'], ['Manuscrit', 'manuscrit'], ['Calligraphie', 'pinceau']]) {
    await page.getByRole('radio', { name: new RegExp(`^${nom}`) }).check();
    await expect(page.locator('html')).toHaveAttribute('data-kanji-font', id);
  }
  await page.getByRole('radio', { name: /^Mincho/ }).check();
  await expect(page.locator('html')).not.toHaveAttribute('data-kanji-font', /./);
});

test('réglage « Style des kanji à tracer » : le modèle passe au stylo puis au feutre, avec les mêmes traits', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByLabel('Nom').fill('Cours');
  await cellule(page, '日').first().click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  /** Contours du modèle dessinés par hanzi-writer pour le kanji à tracer. */
  const contours = async () => {
    await page.getByRole('listitem').filter({ hasText: 'Cours' }).getByRole('link').first().click();
    await page.getByRole('radio', { name: 'Écriture', exact: true }).check();
    await page.getByRole('button', { name: 'Réviser quand même' }).click();
    await expect(page.locator('[data-quiz="pret"]')).toBeVisible();
    const d = await page
      .locator('[data-quiz="pret"] svg path')
      .evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('d') ?? ''))].filter((x) => x.endsWith('Z')));
    await page.getByRole('link', { name: 'Arrêter' }).click();
    return d;
  };

  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('radio', { name: /^Comme la police des kanji \(par défaut\)/ })).toBeChecked();
  await page.getByRole('radio', { name: /^Pinceau$/ }).check();
  await page.getByRole('link', { name: 'Retour' }).click();

  const pinceau = await contours();
  expect(pinceau).toHaveLength(4);
  expect(pinceau.every((d) => /[CQ]/.test(d))).toBe(true);

  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('radio', { name: /^Pinceau$/ })).toBeChecked();
  await page.getByRole('radio', { name: /^Stylo \(trait fin\)/ }).check();
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Stylo \(trait fin\)/ })).toBeChecked();
  await page.getByRole('link', { name: 'Retour' }).click();

  const stylo = await contours();
  expect(stylo).toHaveLength(4);
  expect(stylo.every((d) => /^[MLZ0-9,-]+$/.test(d))).toBe(true);

  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: /^Feutre \(trait épais\)/ }).check();
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Feutre \(trait épais\)/ })).toBeChecked();
  await page.getByRole('link', { name: 'Retour' }).click();

  const feutre = await contours();
  expect(feutre).toHaveLength(4);
  expect(feutre.every((d) => /^[MLZ0-9,-]+$/.test(d))).toBe(true);
  expect(feutre.some((d) => stylo.includes(d))).toBe(false);
});

test('style feutre : le trait du doigt a l’épaisseur du modèle', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: /^Feutre \(trait épais\)/ }).check();
  await page.getByRole('link', { name: 'Retour' }).click();
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByLabel('Nom').fill('Cours');
  await cellule(page, '日').first().click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('listitem').filter({ hasText: 'Cours' }).getByRole('link').first().click();
  await page.getByRole('radio', { name: 'Écriture', exact: true }).check();
  await page.getByRole('button', { name: 'Réviser quand même' }).click();

  const zone = page.locator('[data-quiz="pret"]');
  await expect(zone).toBeVisible();
  const { x, y } = await centre(zone);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 40, { steps: 4 });
  // 72 : épaisseur du feutre pour 日 (FELT_MAX_WIDTH), dans le même repère que le modèle.
  await expect(zone.locator('svg path[stroke-width="72"]')).toHaveCount(1);
  await page.mouse.up();
});
