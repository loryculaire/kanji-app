// Rejoue le parcours du premier jour de docs/essais-telephone.md (essais 1, 4, 5, puis 12 le lendemain) :
// chaque libellé et chaque compteur annoncé dans le document est vérifié ici. Si ce test change, le
// document doit changer aussi.
import { test, expect, type Page } from '@playwright/test';

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  // Un lundi, 10 h, heure locale.
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const ligne = (page: Page, nom: string) => page.getByRole('listitem').filter({ hasText: nom });
const accueil = (page: Page) => page.getByRole('heading', { name: 'Mes sélections' });

async function ouvrirLanceur(page: Page): Promise<void> {
  await ligne(page, 'Essai').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'Essai' })).toBeVisible();
}

async function choisir(page: Page, exercice: string): Promise<void> {
  await page.getByRole('radio', { name: exercice, exact: true }).check();
}

async function arreter(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Arrêter' }).click();
  await expect(accueil(page)).toBeVisible();
}

test('premier jour, tel que décrit dans docs/essais-telephone.md, puis le lendemain', async ({ page }) => {
  test.setTimeout(120_000);

  // Essai 1 : ouvrir le lien.
  await page.goto('./');
  await expect(accueil(page)).toBeVisible();
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 0 nouv.');
  await expect(page.getByRole('link', { name: 'Nouvelle sélection' })).toBeVisible();
  const encadre = page.getByTestId('encadre-installation');
  await expect(encadre).toContainText('Installe l’app sur l’écran d’accueil');
  await expect(encadre.getByText('Comment faire')).toBeVisible();
  await expect(encadre.getByRole('button', { name: 'Masquer' })).toBeVisible();

  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  await expect(page.getByLabel('Nouvelles cartes par jour')).toHaveValue('20');
  await expect(page.getByRole('group', { name: 'Variante de tracé' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Correction en direct' })).toBeChecked();
  await expect(page.getByLabel('Tolérance du tracé')).toHaveValue('1,3');
  await expect(page.getByRole('checkbox', { name: 'Contour gris visible' })).not.toBeChecked();
  await expect(page.getByRole('group', { name: 'Comparaison après tracé libre' })).toBeVisible();
  await expect(page.getByTestId('aide-installation')).toContainText('Installer sur l’écran d’accueil');
  await page.getByRole('link', { name: 'À propos' }).click();
  await expect(page.getByRole('heading', { name: 'À propos' })).toBeVisible();
  await expect(page.getByTestId('version-app')).toContainText('Version de l’app :');
  await expect(page.getByTestId('bibliotheques')).toContainText('Bibliothèques incluses dans l’app');
  await page.getByRole('link', { name: 'Texte de l’Arphic Public License' }).click();
  await expect(page.locator('body')).toContainText('ARPHIC PUBLIC LICENSE');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'À propos' })).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await page.getByRole('link', { name: 'Sauvegarde' }).click();
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(accueil(page)).toBeVisible();

  // Essai 4 : créer une sélection.
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await expect(page.getByRole('group', { name: 'N5' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'N4' })).toBeVisible();
  await expect(page.locator('.kcell .kstate').first()).toHaveText('jamais vu');
  await expect(page.getByText('Coche au moins un kanji pour enregistrer.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  await page.getByRole('checkbox', { name: '日', exact: true }).check();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('alert')).toHaveText('Donne un nom à la sélection.');
  await page.getByLabel('Nom', { exact: true }).fill('Essai');
  await page.getByRole('group', { name: 'N5' }).getByRole('button', { name: 'Tout cocher' }).click();
  await expect(page.getByText('80 kanji cochés')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(accueil(page)).toBeVisible();
  await expect(ligne(page, 'Essai')).toContainText('0 dues · 20 nouv.');
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 20 nouv.');

  await page.getByRole('link', { name: 'Modifier Essai' }).click();
  await page.getByRole('checkbox', { name: '日', exact: true }).uncheck();
  await expect(page.getByText('79 kanji cochés')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(ligne(page, 'Essai')).toContainText('0 dues · 20 nouv.');

  // Essai 5 : l'écran de lancement.
  await ouvrirLanceur(page);
  for (const nom of ['Lecture', 'Rappel', 'Écriture', 'Kanji → kana', 'Kana → kanji', 'Tous mélangés']) {
    await expect(page.getByRole('radio', { name: nom, exact: true })).toBeVisible();
  }
  await expect(page.getByText('0 dues · 20 nouv.')).toBeVisible();
  const explication = page.getByTestId('explication-vide');
  for (const ex of ['Rappel', 'Kana → kanji']) {
    await choisir(page, ex);
    await expect(page.getByText('Rien à réviser pour l’instant.')).toBeVisible();
    await expect(explication).toContainText('Les mots arrivent une fois tous leurs kanji vus');
    await expect(page.getByRole('button', { name: 'Commencer' })).toBeDisabled();
  }

  // Lecture, avec « Commencer », jusqu'au bout : une carte « À revoir », les autres « Facile ».
  await choisir(page, 'Lecture');
  await expect(page.getByText('0 dues · 20 nouv.')).toBeVisible();
  await page.getByRole('button', { name: 'Commencer' }).click();
  const montrer = page.getByRole('button', { name: 'Montrer', exact: true });
  const fin = page.getByRole('heading', { name: 'Séance terminée' });
  let reponses = 0;
  while (reponses < 40) {
    await expect(montrer.or(fin)).toBeVisible();
    if (await fin.isVisible()) break;
    await expect(page.getByTestId('recto').locator('.front-kanji')).toBeVisible();
    await montrer.click();
    await expect(page.getByTestId('verso')).toBeVisible();
    const notes = page.getByTestId('notes');
    if (reponses === 0) {
      // Carte neuve : les délais annoncés dans le document.
      for (const nom of ['À revoir 1 min', 'Difficile 6 min', 'Correct 10 min', 'Facile 8 j']) {
        await expect(notes.getByRole('button', { name: nom, exact: true })).toBeVisible();
      }
    }
    for (const nom of ['À revoir', 'Difficile', 'Correct', 'Facile']) {
      // Chaque bouton porte un délai, par exemple « 10 min » ou « 8 j ».
      await expect(notes.getByRole('button', { name: new RegExp(`^${nom} \\d+ (min|h|j)$`) })).toBeVisible();
    }
    await notes.getByRole('button', { name: new RegExp(`^${reponses === 0 ? 'À revoir' : 'Facile'} `) }).click();
    reponses++;
  }
  await expect(fin).toBeVisible();
  expect(reponses).toBe(21);
  await expect(page.getByText('21 réponses')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réviser quand même' })).toBeVisible();
  await page.getByRole('link', { name: 'Accueil' }).click();
  await expect(ligne(page, 'Essai')).toContainText('0 dues · 0 nouv.');

  // Plus rien de neuf aujourd'hui : « Commencer » est grisé partout, avec l'explication.
  await ouvrirLanceur(page);
  for (const ex of ['Lecture', 'Rappel', 'Écriture', 'Kanji → kana', 'Kana → kanji', 'Tous mélangés']) {
    await choisir(page, ex);
    await expect(page.getByText('Rien à réviser pour l’instant.')).toBeVisible();
    await expect(explication).toContainText('Les 20 nouvelles cartes du jour sont déjà prises');
    await expect(page.getByRole('button', { name: 'Commencer' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Réviser quand même' })).toBeEnabled();
  }

  // Écriture en révision libre : pas de délai sous les notes.
  await choisir(page, 'Écriture');
  await page.getByRole('button', { name: 'Réviser quand même' }).click();
  await expect(page.getByText('Essai · Écriture · libre')).toBeVisible();
  for (const nom of ['Montrer le trait suivant', 'Recommencer', 'Je ne sais pas']) {
    await expect(page.getByRole('button', { name: nom })).toBeVisible();
  }
  await expect(page.getByTestId('etat-trace')).toContainText('Trait 1 /');
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Modèle montré · note proposée : À revoir');
  await expect(page.getByTestId('notes').getByRole('button', { name: 'Correct', exact: true })).toBeVisible();
  await page.getByTestId('notes').getByRole('button', { name: 'Correct', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Je ne sais pas' })).toBeVisible();
  await arreter(page);

  // Rappel en révision libre.
  await ouvrirLanceur(page);
  await choisir(page, 'Rappel');
  await page.getByRole('button', { name: 'Réviser quand même' }).click();
  await expect(page.getByTestId('recto').locator('.front-fr')).toBeVisible();
  await montrer.click();
  await expect(page.getByTestId('verso')).toBeVisible();
  await expect(page.getByTestId('notes').getByRole('button')).toHaveCount(4);
  await arreter(page);

  // Kanji → kana en révision libre.
  await ouvrirLanceur(page);
  await choisir(page, 'Kanji → kana');
  await page.getByRole('button', { name: 'Réviser quand même' }).click();
  await expect(page.getByText('Lecture en kana ?')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Activer le clavier japonais' })).toBeVisible();
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await expect(page.getByRole('button', { name: 'Aide clavier' })).toBeVisible();
  const champ = page.getByRole('textbox', { name: 'Lecture en kana' });
  await expect(page.getByRole('button', { name: 'Valider' })).toBeDisabled();
  await champ.fill('eiga');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Ce sont des lettres latines : passe au clavier japonais.');
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await champ.fill('日本');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Tape la lecture en hiragana.');
  await champ.fill('ぬぬぬ');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Faux : tu as tapé « ぬぬぬ »');
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeVisible();
  await arreter(page);

  // Kana → kanji en révision libre.
  await ouvrirLanceur(page);
  await choisir(page, 'Kana → kanji');
  await page.getByRole('button', { name: 'Réviser quand même' }).click();
  await expect(page.getByTestId('mot-a-tracer')).toBeVisible();
  await expect(page.getByTestId('zone-trace')).toBeVisible();
  await arreter(page);

  // Tous mélangés en révision libre.
  await ouvrirLanceur(page);
  await choisir(page, 'Tous mélangés');
  await page.getByRole('button', { name: 'Réviser quand même' }).click();
  await expect(page.getByText('Essai · Tous mélangés · libre')).toBeVisible();
  await arreter(page);

  // Essai 12 : le lendemain, 20 nouvelles cartes de nouveau ; les mots dont les kanji ont été vus arrivent.
  await page.clock.setSystemTime(new Date(2026, 2, 3, 10, 0, 0));
  await page.reload();
  // La carte notée « À revoir » la veille revient (délai d'un jour) ; celles notées « Facile » non.
  await expect(ligne(page, 'Essai')).toContainText('1 dues · 20 nouv.');
  await ouvrirLanceur(page);
  await choisir(page, 'Rappel');
  await expect(page.getByText(/^\d+ dues · [1-9]\d* nouv\.$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Commencer' })).toBeEnabled();
});
