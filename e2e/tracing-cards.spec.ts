// Cartes « écriture » et « kana → kanji » : énoncé, tracé, note proposée, réglages, homophones.
import { test, expect, type Page } from '@playwright/test';
import {
  creerSelection,
  journal,
  lancerSeance,
  motsEligibles,
  ouvrirAccueil,
  ouvrirTrace,
  reglerTrace,
  semerCartes,
  semerCartesIntroduites,
} from './helpers/app';
import { drawStroke, strokeData, touchPath, zonePoint } from './helpers/strokes';

const NICHI = strokeData('日').medians;
const EI = strokeData('映').medians;
const GA = strokeData('画').medians;
const SHOKU = strokeData('食').medians;

let pageErrors: string[] = [];
let requetesExternes: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  requetesExternes = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost:4173/')) requetesExternes.push(r.url());
  });
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
  expect(requetesExternes).toEqual([]);
});

const recto = (page: Page) => page.getByTestId('recto');
const etat = (page: Page) => page.getByTestId('etat-trace');
const resultat = (page: Page) => page.getByTestId('resultat');
const note = (page: Page, nom: string) => page.getByTestId('notes').getByRole('button', { name: new RegExp(`^${nom}`) });

test('écriture 日, correction en direct, sans erreur : « Correct » présélectionné, rien enregistré avant l’appui', async ({
  page,
}) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await expect(recto(page)).toContainText('jour');
  await expect(recto(page)).toContainText('ニチ');
  await expect(recto(page)).not.toContainText('日');
  await expect(etat(page)).toHaveText('Trait 1 / 4');

  // La zone et toutes ses commandes tiennent sur l'écran d'un iPhone 13, sans défiler.
  const viewport = page.viewportSize()!;
  for (const nom of ['Montrer le trait suivant', 'Recommencer', 'Je ne sais pas']) {
    const box = (await page.getByRole('button', { name: nom }).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  const zone = (await page.getByTestId('zone-trace').boundingBox())!;
  expect(zone.y + zone.height).toBeLessThanOrEqual(viewport.height);
  expect(zone.width).toBeGreaterThanOrEqual(240);

  for (const m of NICHI) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 0 erreur · note proposée : Correct');
  await expect(page.getByTestId('verso')).toContainText('日');
  await expect(note(page, 'Correct')).toHaveClass(/rate-suggested/);
  await expect(note(page, 'Facile')).not.toHaveClass(/rate-suggested/);
  await expect(page.getByTestId('notes').getByRole('button')).toHaveCount(4);
  // Les boutons de note sont visibles sans défiler.
  const bar = (await page.getByTestId('notes').boundingBox())!;
  expect(bar.y + bar.height).toBeLessThanOrEqual(viewport.height);
  expect(await journal(page)).toEqual([]);

  await note(page, 'Correct').click();
  await expect.poll(() => journal(page)).toEqual([{ cardId: '日#ecriture', rating: 'good' }]);
});

test('écriture avec 2 erreurs : « Difficile » proposé, l’utilisateur peut choisir une autre note', async ({ page }) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await drawStroke(page, NICHI[2]);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 1 erreur');
  await drawStroke(page, NICHI[3]);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 2 erreurs');
  for (const m of NICHI) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 2 erreurs · note proposée : Difficile');
  await expect(note(page, 'Difficile')).toHaveClass(/rate-suggested/);
  expect(await journal(page)).toEqual([]);
  await note(page, 'Facile').click();
  await expect.poll(() => journal(page)).toEqual([{ cardId: '日#ecriture', rating: 'easy' }]);
});

test('« Je ne sais pas » montre le modèle et propose « À revoir »', async ({ page }) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await drawStroke(page, NICHI[0]);
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await expect(resultat(page)).toHaveText('Modèle montré · note proposée : À revoir');
  await expect(page.getByTestId('comparaison').getByText('modèle · 4 traits')).toBeVisible();
  await expect(page.getByTestId('comparaison').locator('svg')).toHaveCount(1);
  await expect(note(page, 'À revoir')).toHaveClass(/rate-suggested/);
  await expect(page.getByTestId('notes').getByRole('button')).toHaveCount(4);
  await page.getByRole('button', { name: 'Ordre des traits' }).click();
  await note(page, 'À revoir').click();
  await expect.poll(() => journal(page)).toEqual([{ cardId: '日#ecriture', rating: 'again' }]);
  // La carte ratée revient dans la séance, tracé neuf.
  await expect(etat(page)).toHaveText('Trait 1 / 4');
});

test('écriture en tracé libre : après « Valider », comparaison côte à côte, puis les quatre boutons', async ({ page }) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture', reglages: { tracingMode: 'free' } });
  await expect(etat(page)).toHaveText('Trace librement, puis valide');
  await expect(page.getByTestId('notes')).toHaveCount(0);
  const line = async (y: number) => touchPath(page, [await zonePoint(page, 0.2, y), await zonePoint(page, 0.8, y)]);
  await line(0.3);
  await line(0.7);
  await page.getByRole('button', { name: 'Valider' }).tap();
  const comparaison = page.getByTestId('comparaison');
  await expect(comparaison).toHaveAttribute('data-mode', 'side');
  await expect(comparaison.getByText('toi · 2 traits')).toBeVisible();
  await expect(comparaison.getByText('modèle · 4 traits')).toBeVisible();
  await expect(resultat(page)).toHaveText('Compare avec le modèle, puis note-toi.');
  const boutons = page.getByTestId('notes').getByRole('button');
  await expect(boutons).toHaveCount(4);
  for (const b of await boutons.all()) await expect(b).not.toHaveClass(/rate-suggested/);
  await note(page, 'Difficile').click();
  await expect.poll(() => journal(page)).toEqual([{ cardId: '日#ecriture', rating: 'hard' }]);
});

test('tracé libre : la comparaison superposée est respectée si elle est réglée', async ({ page }) => {
  await ouvrirTrace(page, {
    kanji: ['日'],
    exercice: 'Écriture',
    reglages: { tracingMode: 'free', compareMode: 'over' },
  });
  await touchPath(page, [await zonePoint(page, 0.2, 0.5), await zonePoint(page, 0.8, 0.5)]);
  await page.getByRole('button', { name: 'Valider' }).tap();
  await expect(page.getByTestId('comparaison')).toHaveAttribute('data-mode', 'over');
  await page.getByRole('button', { name: 'Côte à côte' }).tap();
  await expect(page.getByTestId('comparaison')).toHaveAttribute('data-mode', 'side');
});

test('kana → kanji 映画 : recto « えいが », on trace 映 puis 画, indicateur 1/2 puis 2/2, erreurs cumulées', async ({
  page,
}) => {
  await ouvrirTrace(page, { kanji: ['映', '画'], exercice: 'Kana → kanji', mot: '映画|えいが' });
  await expect(recto(page)).toContainText('えいが');
  await expect(recto(page)).not.toContainText('film');
  await expect(page.getByTestId('mot-a-tracer')).not.toContainText('映');
  await expect(page.getByTestId('progression-mot')).toHaveText('Kanji 1/2');
  await expect(etat(page)).toHaveText('Trait 1 / 9');
  await drawStroke(page, EI[3]);
  for (const m of EI) await drawStroke(page, m);
  await expect(page.getByTestId('progression-mot')).toHaveText('Kanji 2/2');
  await expect(page.getByTestId('mot-a-tracer')).toContainText('映');
  await expect(etat(page)).toHaveText('Trait 1 / 8');
  await drawStroke(page, GA[4]);
  for (const m of GA) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 2 erreurs · note proposée : Difficile');
  await expect(page.getByTestId('verso')).toContainText('映画');
  await note(page, 'Correct').click();
  await expect.poll(() => journal(page)).toEqual([{ cardId: '映画|えいが#kana-kanji', rating: 'good' }]);
});

test('kana → kanji en tracé libre : chaque kanji validé, puis comparaison de l’ensemble', async ({ page }) => {
  await ouvrirTrace(page, {
    kanji: ['映', '画'],
    exercice: 'Kana → kanji',
    mot: '映画|えいが',
    reglages: { tracingMode: 'free' },
  });
  await expect(page.getByTestId('progression-mot')).toHaveText('Kanji 1/2');
  await touchPath(page, [await zonePoint(page, 0.2, 0.5), await zonePoint(page, 0.8, 0.5)]);
  await page.getByRole('button', { name: 'Valider' }).tap();
  await expect(page.getByTestId('progression-mot')).toHaveText('Kanji 2/2');
  await expect(etat(page)).toHaveText('Trace librement, puis valide');
  await touchPath(page, [await zonePoint(page, 0.5, 0.2), await zonePoint(page, 0.5, 0.8)]);
  await page.getByRole('button', { name: 'Valider' }).tap();
  const comparaison = page.getByTestId('comparaison');
  await expect(comparaison.getByRole('img', { name: 'Ton tracé de 映' })).toBeVisible();
  await expect(comparaison.getByRole('img', { name: 'Ton tracé de 画' })).toBeVisible();
  await expect(comparaison.getByText('modèle · 9 traits')).toBeVisible();
  await expect(comparaison.getByText('modèle · 8 traits')).toBeVisible();
  await expect(page.getByTestId('notes').getByRole('button')).toHaveCount(4);
});

test('食べる : seul 食 se trace, « べる » est affiché à sa place', async ({ page }) => {
  await ouvrirTrace(page, { kanji: ['食'], exercice: 'Kana → kanji', mot: '食べる|たべる' });
  await expect(recto(page)).toContainText('たべる');
  const mot = page.getByTestId('mot-a-tracer');
  await expect(mot).toContainText('べる');
  await expect(mot.getByTestId('case-kanji')).toHaveCount(1);
  await expect(page.getByTestId('progression-mot')).toHaveCount(0);
  await expect(etat(page)).toHaveText('Trait 1 / 9');
  for (const m of SHOKU) await drawStroke(page, m);
  await expect(resultat(page)).toHaveText('Terminé : 0 erreur · note proposée : Correct');
  await expect(page.getByTestId('verso')).toContainText('食べる');
});

test('homophones : 切る montre son sens si 着る est dans la sélection, pas sinon', async ({ page }) => {
  // 公園 / 講演 ne sont pas dans le contenu N5–N4 ; 切る / 着る (きる) jouent le même rôle.
  await ouvrirTrace(page, { kanji: ['切', '着'], exercice: 'Kana → kanji', mot: '切る|きる' });
  await expect(recto(page)).toContainText('きる');
  await expect(recto(page)).toContainText('couper');
  // Énoncé le plus haut (kana, cases, sens) : la zone et ses commandes tiennent toujours sur l'écran.
  await expect(etat(page)).toHaveText('Trait 1 / 4');
  const bas = (await page.getByRole('button', { name: 'Je ne sais pas' }).boundingBox())!;
  expect(bas.y + bas.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.getByRole('link', { name: 'Arrêter' }).click();

  await creerSelection(page, 'Seul', ['切']);
  await lancerSeance(page, 'Seul', 'Kana → kanji');
  await expect(recto(page)).toContainText('きる');
  await expect(recto(page)).not.toContainText('couper');
});

test('dans « Tout », le sens apparaît dès que l’homophone existe dans une autre sélection', async ({ page }) => {
  await ouvrirAccueil(page);
  await semerCartesIntroduites(page, ['切', '着']);
  await semerCartes(
    page,
    motsEligibles(['切', '着'])
      .filter((id) => id !== '切る|きる')
      .map((id) => `${id}#kana-kanji`),
  );
  await creerSelection(page, 'A', ['切']);
  await creerSelection(page, 'B', ['着']);
  await lancerSeance(page, 'A', 'Kana → kanji');
  await expect(recto(page)).toContainText('きる');
  await expect(recto(page)).not.toContainText('couper');
  await page.getByRole('link', { name: 'Arrêter' }).click();
  await lancerSeance(page, 'Tout', 'Kana → kanji');
  await expect(recto(page)).toContainText('きる');
  await expect(recto(page)).toContainText('couper');
});

test('la tolérance réglée est respectée', async ({ page }) => {
  const decale = NICHI[0].map(([x, y]) => [x + 160, y]);
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture', reglages: { leniency: 0.5 } });
  await drawStroke(page, decale);
  await expect(etat(page)).toHaveText('Trait 1 / 4 · 1 erreur');

  await reglerTrace(page, { leniency: 2 });
  await page.reload();
  await expect(etat(page)).toHaveText('Trait 1 / 4');
  await drawStroke(page, decale);
  await expect(etat(page)).toHaveText('Trait 2 / 4');
});

const contour = (page: Page) => page.getByTestId('zone-trace').locator('path[stroke="rgba(223,227,234,1)"]').first();

test('contour gris : masqué par défaut', async ({ page }) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await expect(etat(page)).toHaveText('Trait 1 / 4');
  await expect(page.getByTestId('zone-trace').locator('svg')).toHaveCount(1);
  await expect(contour(page)).toBeHidden();
});

test('contour gris : visible quand il est réglé', async ({ page }) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture', reglages: { showOutline: true } });
  await expect(etat(page)).toHaveText('Trait 1 / 4');
  await expect(contour(page)).toBeVisible();
});

/**
 * Bas d'un bouton, en pixels CSS depuis le haut de la fenêtre visible : `boundingBox()` est relatif au
 * viewport (pas à la page) ; un élément sous le pli a donc un bas supérieur à la hauteur de la fenêtre.
 */
const basDe = async (page: Page, nom: string) => {
  const b = (await page.getByRole('button', { name: nom }).boundingBox())!;
  return b.y + b.height;
};

test('iPhone SE (375 × 548), énoncé long avec sens : zone et commandes tiennent sans défiler', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 548 });
  await ouvrirTrace(page, { kanji: ['切', '着'], exercice: 'Kana → kanji', mot: '着る|きる' });
  await expect(recto(page)).toContainText('porter');
  await expect(etat(page)).toHaveText(/^Trait 1 \/ \d+$/);
  const zone = (await page.getByTestId('zone-trace').boundingBox())!;
  expect(zone.width).toBeGreaterThanOrEqual(200);
  expect(Math.abs(zone.width - zone.height)).toBeLessThan(1);
  for (const nom of ['Montrer le trait suivant', 'Recommencer', 'Je ne sais pas']) {
    expect(await basDe(page, nom)).toBeLessThanOrEqual(548);
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(548);
  // Le tracé fonctionne dans cette zone plus petite : un trait juste avance, un trait faux est refusé.
  const KIRU = strokeData('着').medians;
  await drawStroke(page, KIRU[0]);
  await expect(etat(page)).toHaveText(/^Trait 2 \/ \d+$/);
  await drawStroke(page, KIRU[KIRU.length - 1]);
  await expect(etat(page)).toHaveText(/^Trait 2 \/ \d+ · 1 erreur$/);
  await drawStroke(page, KIRU[1]);
  await expect(etat(page)).toHaveText(/^Trait 3 \/ \d+ · 1 erreur$/);
});

test('changement de taille puis rotation : la zone suit sans perdre le tracé, les commandes restent atteignables', async ({
  page,
}) => {
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await drawStroke(page, NICHI[0]);
  await expect(etat(page)).toHaveText('Trait 2 / 4');
  const avant = (await page.getByTestId('zone-trace').boundingBox())!.width;

  await page.setViewportSize({ width: 375, height: 548 });
  await expect
    .poll(async () => (await page.getByTestId('zone-trace').boundingBox())!.width)
    .toBeLessThan(avant);
  await expect(etat(page)).toHaveText('Trait 2 / 4');
  expect(await basDe(page, 'Je ne sais pas')).toBeLessThanOrEqual(548);
  // Après le changement de taille, un trait faux est toujours refusé, puis le bon est accepté.
  await drawStroke(page, NICHI[3]);
  await expect(etat(page)).toHaveText('Trait 2 / 4 · 1 erreur');
  await drawStroke(page, NICHI[1]);
  await expect(etat(page)).toHaveText('Trait 3 / 4 · 1 erreur');

  // Paysage : la zone garde au moins 200 px, la page défile hors de la zone pour atteindre les commandes.
  await page.setViewportSize({ width: 664, height: 390 });
  await expect(etat(page)).toHaveText('Trait 3 / 4 · 1 erreur');
  const zone = (await page.getByTestId('zone-trace').boundingBox())!;
  expect(zone.width).toBeGreaterThanOrEqual(200);
  await drawStroke(page, NICHI[2]);
  await expect(etat(page)).toHaveText('Trait 4 / 4 · 1 erreur');
  const jeNeSaisPas = page.getByRole('button', { name: 'Je ne sais pas' });
  await jeNeSaisPas.scrollIntoViewIfNeeded();
  await expect(jeNeSaisPas).toBeInViewport();
  await jeNeSaisPas.click();
  await expect(resultat(page)).toHaveText('Modèle montré · note proposée : À revoir');
});
