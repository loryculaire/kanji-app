// Tout texte japonais affiché (kanji, kana) doit être dans un élément lang="ja" : sans langue, Android
// dessine souvent un caractère Han avec sa variante chinoise (直, 画, 海…), différente des cartes.
import { test, expect, type Page } from './helpers/test';
import { creerSelection, ouvrirAccueil } from './helpers/app';

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

/** Textes visibles contenant un kanji ou un kana, dont l'élément `[lang]` le plus proche n'est pas `ja`. */
async function horsJaponais(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const japonais = /[぀-ヿ㐀-䶿一-鿿々]/;
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent ?? '';
      if (!japonais.test(text)) continue;
      const el = n.parentElement;
      if (!el || !el.checkVisibility()) continue;
      if (el.closest('[lang]')?.getAttribute('lang') !== 'ja') out.push(`${el.tagName.toLowerCase()} : ${text}`);
    }
    return out;
  });
}

async function verifier(page: Page, ecran: string): Promise<void> {
  expect(await horsJaponais(page), ecran).toEqual([]);
}

/** Une lecture juste de chaque élément de la sélection 映 + 画. */
const LECTURES: Record<string, string> = { 映: 'えい', 画: 'が', 映画: 'えいが', 映す: 'うつす', 映る: 'うつる', 映える: 'はえる' };

test('le contrôle détecte bien un kanji hors lang="ja"', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.evaluate(() => {
    const p = document.createElement('p');
    p.textContent = '画';
    document.querySelector('main')!.append(p);
  });
  expect(await horsJaponais(page)).toEqual(['p : 画']);
});

test('lang="ja" partout où un kanji ou un kana de carte est affiché : éditeur, chaque exercice, recto et verso', async ({
  page,
}) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await expect(page.getByRole('checkbox', { name: '画', exact: true })).toBeVisible();
  await verifier(page, 'éditeur de sélection');
  await page.getByRole('link', { name: 'Annuler' }).click();

  await creerSelection(page, 'Cours', ['映', '画']);
  await page.getByRole('listitem').filter({ hasText: 'Cours' }).getByRole('link').first().click();
  await page.getByRole('radio', { name: 'Tous mélangés', exact: true }).check();
  await page.getByRole('button', { name: 'Réviser quand même' }).click();

  const saisie = page.getByRole('textbox', { name: 'Lecture en kana' });
  const montrer = page.getByRole('button', { name: 'Montrer', exact: true });
  const jeNeSaisPas = page.getByRole('button', { name: 'Je ne sais pas' });
  const fin = page.getByRole('heading', { name: 'Séance terminée' });
  const vus = new Set<string>();
  let fauxVu = false;
  for (let i = 0; i < 40 && !(await fin.isVisible()); i++) {
    await expect(saisie.or(montrer).or(jeNeSaisPas).or(fin)).toBeVisible();
    if (await fin.isVisible()) break;
    await verifier(page, `recto ${i}`);
    if (await saisie.isVisible()) {
      vus.add('kanji-kana');
      const ecrit = (await page.getByTestId('recto').locator('[lang=ja]').textContent())!;
      const aide = page.getByRole('button', { name: 'Fermer l’aide' });
      if (await aide.isVisible()) await aide.click();
      if (!fauxVu) {
        // Une mauvaise réponse d'abord : « tu as tapé « … » » affiche du japonais.
        fauxVu = true;
        await saisie.fill('ぬ');
        await page.getByRole('button', { name: 'Valider' }).click();
        await expect(page.getByTestId('resultat')).toContainText('Faux');
        await verifier(page, `verso faux ${ecrit}`);
        await page.getByRole('button', { name: 'Continuer' }).click();
        continue;
      }
      await saisie.fill(LECTURES[ecrit]);
      await page.getByRole('button', { name: 'Valider' }).click();
      await expect(page.getByTestId('resultat')).toHaveText('Juste');
    } else if (await jeNeSaisPas.isVisible()) {
      vus.add('trace');
      await jeNeSaisPas.click();
      await expect(page.getByTestId('comparaison')).toBeVisible();
    } else {
      vus.add('montrer');
      await montrer.click();
    }
    await expect(page.getByTestId('verso')).toBeVisible();
    await verifier(page, `verso ${i}`);
    await page.getByTestId('notes').getByRole('button', { name: /^Correct/ }).click();
  }
  await expect(fin).toBeVisible();
  expect([...vus].sort()).toEqual(['kanji-kana', 'montrer', 'trace']);
  expect(fauxVu).toBe(true);
});
