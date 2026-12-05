import { test, expect, type Page } from './helpers/test';
import { creerSelection, ouvrirAccueil } from './helpers/app';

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

/** Marque ces cartes comme introduites, échéance lointaine : elles ne sont plus servies. */
async function semer(page: Page, cardIds: string[]): Promise<void> {
  await page.evaluate(async (ids) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('states', 'readwrite');
    for (const cardId of ids) {
      tx.objectStore('states').put({
        cardId,
        introducedOn: '2020-01-01',
        exposures: 1,
        fsrs: {
          due: new Date('2999-01-01'),
          stability: 100,
          difficulty: 5,
          elapsed_days: 0,
          scheduled_days: 100,
          reps: 1,
          lapses: 0,
          learning_steps: 0,
          state: 2,
          last_review: new Date('2020-01-01'),
        },
      });
    }
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, cardIds);
}

async function lireEtat(page: Page, cardId: string) {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const row = await new Promise<{ exposures: number } | undefined>((res, rej) => {
      const r = db.transaction('states').objectStore('states').get(id);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return row?.exposures ?? 0;
  }, cardId);
}

/** Seule la carte `cible` reste à servir ; la séance « Kanji → kana » est lancée. */
async function ouvrir(page: Page, kanji: string[], autres: string[], cible?: string): Promise<void> {
  await ouvrirAccueil(page);
  await semer(page, autres.map((e) => `${e}#kanji-kana`));
  await creerSelection(page, 'Cours', kanji);
  await page.getByRole('listitem').filter({ hasText: 'Cours' }).getByRole('link').first().click();
  await page.getByRole('radio', { name: 'Kanji → kana', exact: true }).check();
  await page.getByRole('button', { name: 'Commencer' }).click();
  if (cible) await expect(page.getByTestId('recto').locator('[lang=ja]')).toHaveText(cible);
}

/** Une lecture juste de chaque carte du périmètre 映 + 画. */
const LECTURES: Record<string, string> = { 映: 'えい', 画: 'が', 映画: 'えいが', 映す: 'うつす', 映る: 'うつる', 映える: 'はえる' };

const champ = (page: Page) => page.getByRole('textbox', { name: 'Lecture en kana' });
const aide = (page: Page) => page.getByRole('heading', { name: 'Activer le clavier japonais' });
const fermerAide = async (page: Page) => {
  // Première carte de l'exercice : l'aide s'ouvre d'elle-même.
  await expect(aide(page)).toBeVisible();
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await expect(aide(page)).toHaveCount(0);
};

test('mot juste : « Juste », seulement Difficile / Correct / Facile', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await champ(page).fill('えいが');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
  await expect(page.getByRole('button', { name: /^Difficile/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Correct/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Facile/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^À revoir/ })).toHaveCount(0);
  await page.getByRole('button', { name: /^Correct/ }).click();
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(1);
});

test('mot faux : bonne réponse, un seul bouton « Continuer », la carte est notée À revoir et revient', async ({
  page,
}) => {
  // Les autres mots de 映 sont déjà vus : seule 映画 reste à servir, elle revient donc aussitôt.
  await ouvrir(page, ['映', '画'], ['映', '画', '映す|うつす', '映る|うつる', '映える|はえる'], '映画');
  await fermerAide(page);
  await champ(page).fill('えいか');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('verso')).toContainText('えいが');
  await expect(page.getByTestId('resultat')).toContainText('Faux');
  await expect(page.getByTestId('notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Correct' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByTestId('recto')).toHaveText('映画');
  await expect(champ(page)).toHaveValue('');
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(1);
});

test('kanji seul : une lecture quelconque est juste, les autres sont listées ensuite', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['画', '映画|えいが'], '映');
  await fermerAide(page);
  await champ(page).fill('うつる');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
  const autres = page.getByTestId('autres-lectures');
  await expect(autres).toContainText('エイ');
  await expect(autres).toContainText('うつす');
  await expect(autres).not.toContainText('うつる');
  await expect(autres).not.toContainText('.');
  await expect(page.getByRole('button', { name: /^Correct/ })).toBeEnabled();
});

test('autre lecture : message, nouvelle saisie, aucune faute comptée', async ({ page }) => {
  await ouvrir(page, ['明', '日'], ['明', '日', '明るい|あかるい', '明日|あす'], '明日');
  await fermerAide(page);
  await champ(page).fill('あす');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toContainText('autre lecture, on attend celle qui veut dire');
  await expect(page.getByTestId('resultat')).toContainText('demain');
  await expect(page.getByTestId('notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
  await expect(champ(page)).toHaveValue('');
  expect(await lireEtat(page, '明日|あした#kanji-kana')).toBe(0);
  await champ(page).fill('あした');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
});

test('même forme, autre lecture (明日 あした / あす) : le recto montre le sens attendu', async ({ page }) => {
  await ouvrir(page, ['明', '日'], ['明', '日', '明るい|あかるい', '明日|あす'], '明日');
  await fermerAide(page);
  await expect(page.getByTestId('recto')).toContainText('demain');
});

test('forme écrite à une seule lecture (映画) : pas d’indice de sens au recto', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await expect(page.getByTestId('recto')).toHaveText('映画');
});

test('champ vide : « Valider » inactif ; attributs du champ', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await expect(page.getByRole('button', { name: 'Valider' })).toBeDisabled();
  await expect(champ(page)).toHaveAttribute('lang', 'ja');
  await expect(champ(page)).toHaveAttribute('autocapitalize', 'off');
  await expect(champ(page)).toHaveAttribute('autocorrect', 'off');
  await champ(page).fill('え');
  await expect(page.getByRole('button', { name: 'Valider' })).toBeEnabled();
  const box = await page.getByRole('button', { name: 'Valider' }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

test('lettres latines : aucune faute, l’aide s’ouvre', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await expect(aide(page)).toHaveCount(0);
  await champ(page).fill('eiga');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(aide(page)).toBeVisible();
  await expect(page.getByTestId('resultat')).toContainText('lettres latines');
  await expect(champ(page)).toBeFocused();
  await expect(page.getByTestId('notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(0);
});

test('saisie avec kanji : « Tape la lecture en hiragana », aucune faute', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await champ(page).fill('映画');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Tape la lecture en hiragana.');
  await expect(champ(page)).toBeFocused();
  await expect(page.getByTestId('notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(0);
});

/** Événement clavier de composition IME sur le champ. */
async function composition(page: Page, type: 'start' | 'end'): Promise<void> {
  await champ(page).evaluate((el, t) => {
    el.dispatchEvent(new CompositionEvent(`composition${t}`, { bubbles: true }));
  }, type);
}

test('IME : Entrée pendant une composition ne valide pas ; « Valider » attend la fin ; Entrée ensuite valide', async ({
  page,
}) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await composition(page, 'start');
  await champ(page).fill('えいが');
  await champ(page).evaluate((el) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true }));
  });
  await expect(page.getByTestId('resultat')).toHaveCount(0);
  await expect(page.getByTestId('verso')).toHaveCount(0);

  // « Valider » en pleine composition : rien tant qu'elle n'est pas finie, puis le texte converti est validé.
  await cliquerValider(page);
  await expect(page.getByTestId('verso')).toHaveCount(0);
  await composition(page, 'end');
  await page.clock.runFor(50);
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
});

/** Appui sur « Valider » sans déplacer le focus (comme un tap sur iPhone, le champ garde son clavier). */
async function cliquerValider(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Valider' }).evaluate((b) => (b as HTMLButtonElement).click());
}

test('IME : compositionstart sans compositionend, blur, puis Valider valide', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await composition(page, 'start');
  await champ(page).fill('えいが');
  await champ(page).blur();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
});

test('IME : « Valider » pendant une composition sans fin finit par valider, une seule fois', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await composition(page, 'start');
  await champ(page).fill('えいが');
  await cliquerValider(page);
  await cliquerValider(page);
  await expect(page.getByTestId('verso')).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
  await page.clock.runFor(1000);
  await page.getByRole('button', { name: /^Correct/ }).click();
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(1);
});

test('IME : Entrée hors composition valide', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await composition(page, 'start');
  await champ(page).fill('えいが');
  await composition(page, 'end');
  await expect(page.getByTestId('resultat')).toHaveCount(0);
  await champ(page).press('Enter');
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
});

test('le champ a le focus à chaque carte, après une note et après « Continuer »', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映'], undefined);
  await fermerAide(page);
  await expect(champ(page)).toBeFocused();
  const premier = (await page.getByTestId('recto').innerText()).trim();
  // Réponse fausse : « Continuer », la carte suivante prend le focus.
  await champ(page).fill('ん');
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByTestId('recto')).toBeVisible();
  await expect(champ(page)).toBeFocused();
  // Réponse juste : une note, la carte suivante prend le focus.
  const courant = (await page.getByTestId('recto').innerText()).trim();
  await champ(page).fill(LECTURES[courant]);
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.getByRole('button', { name: /^Correct/ }).click();
  await expect(page.getByTestId('recto')).toBeVisible();
  await expect(champ(page)).toBeFocused();
  expect(premier).toBeTruthy();
});

test('l’aide s’affiche d’elle-même une seule fois, même après rechargement', async ({ page }) => {
  await ouvrir(page, ['映', '画'], [], undefined);
  await expect(aide(page)).toBeVisible();
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await expect(aide(page)).toHaveCount(0);
  // Bonne réponse : la carte suivante est celle d'un autre élément ; l'aide ne revient pas.
  const premier = (await page.getByTestId('recto').innerText()).trim();
  await champ(page).fill(LECTURES[premier]);
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.getByRole('button', { name: /^Correct/ }).click();
  await expect(page.getByTestId('recto')).not.toHaveText(premier);
  await expect(champ(page)).toBeVisible();
  await expect(aide(page)).toHaveCount(0);
  const autre = (await page.getByTestId('recto').innerText()).trim();

  await page.reload();
  await expect(page.getByTestId('recto')).toHaveText(autre);
  await expect(aide(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Aide clavier' }).click();
  await expect(aide(page)).toBeVisible();
});
