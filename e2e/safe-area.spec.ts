// Zones sûres de l'iPhone (encoche, barre d'accueil) : avec viewport-fit=cover et l'app en standalone,
// aucune commande ne doit passer dessous. Chromium simule les marges système par le protocole DevTools.
import { test, expect, type Page } from '@playwright/test';
import { ouvrirAccueil, ouvrirTrace } from './helpers/app';

const HAUT = 47;
const BAS = 34;
const COTE = 12;

async function simulerEncoche(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: HAUT, bottom: BAS, left: COTE, right: COTE },
  });
}

const marges = (page: Page) =>
  page.locator('main.screen').evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map((v) => parseFloat(v));
  });

test('pages ordinaires : les marges de l’écran ajoutent les zones sûres', async ({ page }) => {
  await simulerEncoche(page);
  await ouvrirAccueil(page);
  expect(await marges(page)).toEqual([12 + HAUT, 14 + COTE, 48 + BAS, 14 + COTE]);
});

test('écran de tracé : zone et commandes au-dessus de la barre d’accueil, sous l’encoche', async ({ page }) => {
  await simulerEncoche(page);
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 1 / 4');
  const [haut, droite, bas, gauche] = await marges(page);
  expect(bas).toBe(8 + BAS);
  expect(haut).toBeGreaterThanOrEqual(HAUT);
  expect(gauche).toBeGreaterThanOrEqual(COTE);
  expect(droite).toBeGreaterThanOrEqual(COTE);
  const hauteur = page.viewportSize()!.height;
  for (const nom of ['Montrer le trait suivant', 'Recommencer', 'Je ne sais pas']) {
    const b = (await page.getByRole('button', { name: nom }).boundingBox())!;
    expect(b.y + b.height, nom).toBeLessThanOrEqual(hauteur - BAS);
  }
  const recto = (await page.getByTestId('recto').boundingBox())!;
  expect(recto.y).toBeGreaterThanOrEqual(HAUT);
});

test('le repli 100vh précède 100dvh dans la mise en page du tracé (feuille de style servie)', async ({ page }) => {
  await ouvrirAccueil(page);
  // Le CSSOM ne garde que la dernière déclaration comprise : on lit donc le texte de la feuille servie.
  const css = await page.evaluate(async () => {
    const liens = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]'));
    return (await Promise.all(liens.map(async (l) => (await fetch(l.href)).text()))).join('\n');
  });
  const bloc = /\.screen:has\(>\s*\.trace-card-active\)\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(bloc).toMatch(/height:\s*100vh;\s*height:\s*100dvh/);
  expect(bloc).toMatch(/padding-bottom:\s*calc\(8px \+ env\(safe-area-inset-bottom(,\s*0px)?\)\)/);
});
