# App kanji – plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construire l'app web installable de révision de kanji (N5/N4) décrite par la spec : cinq exercices, calendrier façon Anki, tracé au doigt, hors-ligne complet, sauvegarde par fichier.

**Architecture:** Une application statique React, sans serveur. Le contenu (kanji, mots, tracés) est fabriqué par un script Node à partir de sources libres et versionné sous forme de fichiers JSON par niveau, que l'app charge par motif de nom : ajouter un niveau revient à ajouter des fichiers. Toute la logique (calendrier, files de séance, règles d'apparition, validation des lectures) vit dans `src/domain/` en fonctions pures testées ; l'interface et le stockage IndexedDB ne font que les appeler.

**Tech Stack:** TypeScript, React 19, Vite, `vite-plugin-pwa`, Dexie (IndexedDB), `ts-fsrs`, `hanzi-writer`, Vitest (+ `fake-indexeddb`), Playwright, GitHub Actions + GitHub Pages.

**Spec:** `docs/spec.md`. Le prototype de tracé de référence est dans `docs/prototype-trace/`.

## Global Constraints

- Interface entièrement en français. Libellés fixés : `À revoir`, `Difficile`, `Correct`, `Facile`, `Tout`, `Nouvelle sélection`, `Réviser quand même`, `Sauvegarder`, `Restaurer`, `Recommencer`, `Montrer le trait suivant`, `Annuler le trait`, `Effacer`, `Valider`, `Côte à côte`, `Superposé`, `Ordre des traits`.
- Aucune requête réseau à l'exécution en dehors des fichiers de l'app elle-même. Pas de CDN, pas de polices distantes, pas de télémétrie.
- Identifiants stables : kanji = le caractère (`映`) ; mot = `forme|lecture` (`映画|えいが`) ; carte = `élément#exercice` (`映#ecriture`). Ils ne changent jamais.
- Défauts : 20 nouvelles cartes par jour ; tracé en correction en direct ; tolérance 1,3 ; contour gris masqué ; comparaison côte à côte.
- Calendrier : paliers d'apprentissage 1 min puis 10 min, réapprentissage 10 min, rétention visée 0,9, changement de journée à 4 h heure locale.
- Cibles : Safari iOS et Chrome Android, versions courantes. Largeur de référence 390 px.
- Dépôt public : rien de personnel (nom, e-mail, notes) n'y est versionné.
- Les sources de données et leurs licences sont créditées dans l'écran « À propos ».
- Commandes : `npm test` (Vitest), `npm run e2e -- --trace off` (Playwright, profil iPhone 13), `npm run build`.
- Dépôt : nom proposé `kanji-app`, à confirmer par le porteur du projet avant la Tâche 1. L'adresse `https://<compte>.github.io/<dépôt>/` est définitive une fois l'app utilisée.

## Écarts assumés par rapport à la spec

- **Sources.** Les serveurs EDRDG et tanos.co.uk sont refusés par le réseau de l'environnement de construction ; `raw.githubusercontent.com` et npm passent. On utilise donc deux dépôts qui redistribuent ces mêmes données : `davidluzgouveia/kanji-data` (kanji, lectures, niveau JLPT, issu de KANJIDIC ; commit `00fd7079c3890f430759536f91aa5e854ec0ca4f`) et `jamsinclair/open-anki-jlpt-decks` (vocabulaire par niveau, issu des listes tanos ; commit `1ad66734417aca9dbcca6b2d5ee440cb13ab3ba0`). Les tracés viennent de `hanzi-writer-data-jp@0.0.1` par npm (la version 0.0.2 est vide). Ces sources sont en anglais : tout le français est rédigé par le constructeur (Tâche 4).
- **Constat chiffré à porter au porteur du projet.** N5 et N4 comptent 245 kanji, tous couverts par les données de tracé. Sur environ 1 390 mots des listes N5/N4 : 281 sont en kana seuls (exclus), 203 sont un kanji seul (rattachés à leur kanji), 356 sont utilisables, et 546 contiennent un kanji de niveau N3 ou plus (遊ぶ, 暑い, 洗う, 椅子) et restent donc cachés par la règle de la spec. Le plan applique la spec telle quelle. L'ensemble des kanji chargés étant une donnée, élargir plus tard ne demande pas de code.

## Review Focus

1. **Geste de tracé interrompu** (`touchcancel`, doigt qui sort de la zone, app mise en arrière-plan en plein trait) : le trait suivant doit être accepté sans rien toucher d'autre. Test en Tâche 2.
2. **Fichier de restauration invalide** (autre app, JSON tronqué, version de format plus récente) : message clair, données en place intactes. Test en Tâche 9.
3. **Historique orphelin** après une mise à jour du contenu (carte dont l'élément n'existe plus) : ignoré partout, jamais supprimé, aucune erreur. Tests en Tâches 6 et 8.
4. **Horloge inhabituelle** (trois semaines sans ouvrir l'app, heure reculée, changement de fuseau, séance à cheval sur 4 h) : la file se construit, aucun délai négatif n'est affiché. Tests en Tâches 7 et 8.
5. **Saisie inattendue dans « kanji → kana »** (vide, espaces, katakana, lettres latines parce que le clavier japonais n'est pas actif) : jamais d'erreur ; des lettres latines ne comptent pas comme une faute mais déclenchent l'aide clavier. Tests en Tâches 5 et 12.

---

## Structure des fichiers

```
content/fr/level-5.json, level-4.json     français relu, modifiable à la main
content/sources.lock.json                 URL et commits des sources
tools/content/                            fetch.ts, csv.ts, assemble.ts, validateFr.ts, build.ts (+ *.test.ts, fixtures/)
src/content/data/level-N.json             contenu généré, versionné
src/content/data/strokes-N.json           tracés générés, versionnés
src/content/index.ts                      chargement et index du contenu
src/domain/                               types.ts, kana.ts, eligibility.ts, day.ts, scheduler.ts,
                                          queue.ts, freeReview.ts, progress.ts, tracingGrade.ts,
                                          backupReminder.ts (+ un *.test.ts par fichier)
src/storage/                              db.ts, repo.ts, backup.ts (+ tests)
src/ui/tracing/                           hanziAdapter.ts, TracingLive.tsx, TracingFree.tsx, TracingCompare.tsx
src/ui/screens/                           Home, SelectionEditor, Launcher, Session, Settings, Backup, About, InstallHelp
src/ui/cards/                             un composant par exercice + RatingBar.tsx
e2e/                                      *.spec.ts
.github/workflows/deploy.yml
```

---

### Task 1 : Dépôt, squelette et mise en ligne

**Préalable (le porteur du projet) :** confirmer le nom du dépôt ; après création, le rendre public et activer Pages (Settings → Pages → Source : GitHub Actions). Le constructeur ne peut créer qu'un dépôt privé.

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `playwright.config.ts`, `.github/workflows/deploy.yml`, `e2e/offline.spec.ts`, `README.md`, `docs/spec.md`, `docs/prototype-trace/`

**Interfaces:**
- Produces: commandes `npm test`, `npm run e2e`, `npm run build`, `npm run dev` ; `vite.config.ts` avec `base: '/<dépôt>/'` ; projet Playwright `iphone` (`devices['iPhone 13']`) qui lance `vite preview` sur le build.

- [x] **Step 1 :** Créer le dépôt (`gh api user/repos -f name=<dépôt> -F private=true`), l'attacher à la session, y copier la spec et le prototype.
- [x] **Step 2 : Écrire le test e2e qui échoue**

```ts
// e2e/offline.spec.ts
test("l'app se recharge sans réseau", async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
});
test('aucune requête vers un autre hôte', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', r => { if (new URL(r.url()).origin !== new URL(page.url()).origin) foreign.push(r.url()); });
  await page.goto('./'); await page.waitForLoadState('networkidle');
  expect(foreign).toEqual([]);
});
```

- [x] **Step 3 :** `npm run e2e -- --trace off` → ÉCHEC (pas d'app).
- [x] **Step 4 :** Mettre en place Vite + React + TS + `vite-plugin-pwa` (precache de tous les fichiers du build, manifeste avec nom, icônes 192/512 et `display: 'standalone'`, nouvelle version activée au lancement suivant), un écran d'accueil vide titré « Mes sélections », Vitest et Playwright.
- [x] **Step 5 :** `npm run build && npm run e2e -- --trace off` → 2 tests passent.
- [x] **Step 6 :** Écrire `deploy.yml` : sur push vers `main`, `npm ci`, `npm test`, `npm run build`, puis déploiement Pages (`actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`).
- [ ] **Step 7 :** Commit. Pousser sur `main` une fois l'accord du porteur du projet obtenu ; vérifier que l'adresse Pages répond.

### Task 2 : Composants de tracé, sur une page d'essai

Construit en premier parce que c'est le risque principal ; se termine par un essai du porteur du projet sur son iPhone.

**Files:**
- Create: `src/ui/tracing/hanziAdapter.ts`, `TracingLive.tsx`, `TracingFree.tsx`, `TracingCompare.tsx`, `src/domain/tracingGrade.ts` (+ test), `src/ui/screens/TracingLab.tsx` (route `#lab`, supprimée à la Tâche 13), `e2e/tracing.spec.ts`, `e2e/helpers/strokes.ts`

**Interfaces:**
- Produces:

```ts
export interface StrokeData { strokes: string[]; medians: number[][][] }   // format hanzi-writer
export function suggestRating(mistakes: number, hintUsed: boolean): Rating; // 0→'good', 1–2→'hard', ≥3 ou indice→'again'
<TracingLive char={string} data={StrokeData} leniency={number} showOutline={boolean}
             onDone={(r: { mistakes: number; hintUsed: boolean }) => void} />
<TracingFree onValidated={(drawing: string /* data URL PNG */, strokeCount: number) => void} />
<TracingCompare items={{ char: string; data: StrokeData; drawing: string; strokeCount: number }[]}
                mode={'side' | 'over'} />
```

- `hanziAdapter.ts` est le seul fichier qui importe `hanzi-writer` (version épinglée exactement).
- `TracingLab` (route `#lab`) enchaîne 日, 本, 食, 映画, 語, 日本語 avec les deux variantes, comme le prototype. Elle disparaît à la Tâche 13. *(Note : laboratoire supprimé à la Tâche 13 ; ses tests de robustesse passent désormais par les vraies cartes de séance.)*

- [x] **Step 1 : Tests unitaires de `suggestRating`**

```ts
expect(suggestRating(0, false)).toBe('good');
expect(suggestRating(2, false)).toBe('hard');
expect(suggestRating(3, false)).toBe('again');
expect(suggestRating(0, true)).toBe('again');
```

- [x] **Step 2 : Tests e2e qui échouent** (`e2e/helpers/strokes.ts` fournit `drawStroke(page, median)` qui rejoue une médiane du modèle en événements tactiles, et `cancelMidStroke(page)` qui émet `touchstart`, deux `touchmove`, puis `touchcancel`).

```ts
test('correction en direct : un tracé juste termine le kanji sans erreur', ...);   // 日 → onDone {mistakes:0}
test('un trait faux compte une erreur et le trait juste passe ensuite', ...);
test('indice automatique après 3 erreurs sur le même trait', ...);
test('geste annulé par le système : le trait suivant est accepté', async ({ page }) => {
  await cancelMidStroke(page);
  await drawStroke(page, medians[0]);
  await expect(page.getByText('Trait 2 / 4')).toBeVisible();
});
test('doigt qui sort de la zone puis revient : le trait suivant est accepté', ...);
test('mise en arrière-plan en plein trait : le trait suivant est accepté', ...);   // dispatch visibilitychange
test('tracer verticalement ne fait pas défiler la page', ...);                    // scrollY inchangé
test('Recommencer remet à zéro à tout moment, même en plein trait', ...);
test('tracé libre : annuler, effacer, valider, puis comparaison côte à côte et superposée', ...);
test('mot de deux kanji : 映 puis 画, indicateur de progression', ...);
```

- [x] **Step 3 :** Lancer → ÉCHEC.
- [x] **Step 4 :** Implémenter. Exigences non déterminées par les tests : `touch-action: none` sur la zone ; écoute de `pointercancel`, `touchcancel`, `blur` et `visibilitychange` qui abandonne le trait en cours ; le composant recrée son instance `hanzi-writer` quand `char` change et la détruit au démontage ; aucun `setTimeout` ne survit au démontage.
- [x] **Step 5 :** Chercher la cause du blocage vu par le porteur du projet sur le prototype (correction en direct inerte jusqu'à un changement d'onglet) avec la compétence `superpowers:systematic-debugging`, en partant de `docs/prototype-trace/template.html`. Consigner la cause, ou l'absence de reproduction, dans `docs/trace-blocage.md`.
- [x] **Step 6 :** `npm test && npm run e2e -- --trace off` → tout passe.
- [ ] **Step 7 :** Commit, déployer, et demander au porteur du projet d'essayer `…/#lab` au doigt (cinq minutes, les deux variantes, 日本語 compris). La tâche n'est close qu'après son retour. *(Note : `#lab` n'existe plus depuis la Tâche 13 ; l'essai au doigt se fait dans une séance « Écriture » ou « Kana → kanji ».)*

### Task 3 : Fabrication du contenu

**Files:**
- Create: `tools/content/fetch.ts`, `csv.ts`, `assemble.ts`, `validateFr.ts`, `build.ts`, `tools/content/*.test.ts`, `tools/content/fixtures/`, `content/sources.lock.json`, `src/domain/types.ts`

**Interfaces:**
- Produces (dans `src/domain/types.ts`) :

```ts
export type Level = 1 | 2 | 3 | 4 | 5;
export type Exercise = 'lecture' | 'rappel' | 'ecriture' | 'kanji-kana' | 'kana-kanji';
export const KANJI_EXERCISES = ['lecture', 'ecriture', 'kanji-kana'] as const;
export const WORD_EXERCISES = ['lecture', 'rappel', 'kanji-kana', 'kana-kanji'] as const;
export type Rating = 'again' | 'hard' | 'good' | 'easy';
export type ElementId = string;   // '映' ou '映画|えいが'
export type CardId = string;      // '映#ecriture'
export interface SoloWord { kana: string; fr: string[] }
export interface KanjiEntry { id: string; level: Level; fr: string[]; on: string[] /* katakana */; kun: string[] /* 'うつ.る' */; solo: SoloWord[] }
export interface WordEntry { id: string; written: string; kana: string; level: Level; fr: string[]; kanji: string[] }
export interface LevelContent { level: Level; kanji: KanjiEntry[]; words: WordEntry[] }
export interface FrFile { kanji: Record<string, string[]>; words: Record<string, string[]> } // clés = identifiants ; les mots d'un seul kanji y figurent aussi
```

- Produces (outils) :

```ts
export function parseDeckCsv(text: string, level: Level): { written: string; kana: string; en: string }[];
export function kanjiOf(written: string): string[];      // caractères U+4E00–U+9FFF ; '々' n'est pas un kanji
export function assemble(input: { kanjiData: unknown; decks: Record<number, string>; levels: Level[]; fr: Record<number, FrFile> }):
  { levels: LevelContent[]; report: { missingFr: string[]; missingStrokes: string[]; blockedWords: string[]; kanaOnly: number; solo: number } };
export function validateFr(fr: FrFile): string[];        // erreurs : entrée vide, plus de 3 sens, sens de plus de 6 mots
```

- CLI : `npm run content:fetch` ; `npm run content:build -- --levels 5,4` écrit `src/content/data/level-N.json` et `strokes-N.json`, et sort en code 1 si `missingFr`, `missingStrokes` ou `validateFr` ne sont pas vides ; `--draft <dossier>` écrit ailleurs, tolère le français manquant et produit `todo-level-N.json` (identifiant → sens anglais).

- [x] **Step 1 : Tests qui échouent**, sur des fixtures de quelques lignes :

```ts
expect(kanjiOf('食べる')).toEqual(['食']);
expect(kanjiOf('時々')).toEqual(['時']);
expect(parseDeckCsv('expression,reading,meaning,tags,guid\n足; 脚,あし,"foot, leg",JLPT_N5,x', 5)[0].written).toBe('足');
// assemble, niveaux [5,4] :
//  - un mot en kana seuls est absent et compté dans kanaOnly
//  - 本|ほん n'est pas dans words ; il est dans kanji 本 .solo = [{ kana:'ほん', fr:['livre'] }]
//  - 食べる|たべる est dans words avec kanji ['食']
//  - un mot présent en N5 et en N4 n'apparaît qu'une fois, level 5
//  - 遊ぶ (遊 est N3) est absent de words et listé dans blockedWords
//  - 明日|あした et 明日|あす sont deux entrées distinctes
//  - un kanji sans entrée fr est listé dans missingFr ; sans tracé, dans missingStrokes
//  - les lectures on sortent en katakana : 映 → ['エイ']
// stabilité : assemble deux fois de suite → mêmes identifiants, même ordre
```

- [x] **Step 2 :** `npm test -- tools/content` → ÉCHEC.
- [x] **Step 3 :** Implémenter `fetch.ts` (télécharge les deux fichiers sources aux commits du verrou dans `content/sources/`, ignoré par git), puis `csv.ts`, `assemble.ts`, `validateFr.ts`, `build.ts`.
- [x] **Step 4 :** `npm test -- tools/content` → passe.
- [x] **Step 5 :** `npm run content:fetch && npm run content:build -- --levels 5,4 --draft /tmp/draft` → rapport attendu : 245 kanji, environ 356 mots, 0 tracé manquant.
- [x] **Step 6 : Preuve d'extensibilité.** `npm run content:build -- --levels 5,4,3 --draft /tmp/draft-n3` → se termine, le rapport contient des kanji et des mots de niveau 3, aucun fichier du dépôt n'est modifié. Consigner les chiffres dans le README.
- [x] **Step 7 :** Commit.

### Task 4 : Français N5 et N4

Tâche de rédaction, sans cycle de test : la vérification est la construction du contenu.

**Files:**
- Create: `content/fr/level-5.json`, `content/fr/level-4.json`, `src/content/data/level-5.json`, `level-4.json`, `strokes-5.json`, `strokes-4.json`

- [x] **Step 1 :** Partir de `/tmp/draft/todo-level-N.json`. Rédiger par lots d'une centaine d'entrées : un à trois sens, le plus courant d'abord, quelques mots chacun, en minuscules, sans article superflu ; verbes à l'infinitif ; pour les mots d'un seul kanji, le sens du mot et non celui du kanji.
- [ ] **Step 2 :** Relecture par un second agent : tous les kanji, un mot sur cinq, et tous les mots ayant plusieurs lectures ou des homophones. Corriger.
- [x] **Step 3 :** `npm run content:build -- --levels 5,4` → code 0, `missingFr` vide.
- [x] **Step 4 :** Commit du français et des fichiers générés.

### Task 5 : Validation des lectures tapées

**Files:** Create `src/domain/kana.ts`, `src/domain/kana.test.ts`

**Interfaces:**
- Consumes: `KanjiEntry`, `WordEntry`.
- Produces:

```ts
export function toHiragana(s: string): string;                 // katakana → hiragana, espaces retirés
export function hasLatin(s: string): boolean;
export function kanjiReadingAccepts(k: KanjiEntry, input: string): boolean;
export function checkWordReading(w: WordEntry, input: string, allWords: WordEntry[]): 'correct' | 'autre-lecture' | 'faux';
```

- [x] **Step 1 : Tests qui échouent**

```ts
const ei = { id:'映', on:['エイ'], kun:['うつ.る','は.える','-ば.え'], solo:[], ... };
for (const ok of ['えい','エイ',' えい ','うつ','うつる','はえる','ば','ばえ']) expect(kanjiReadingAccepts(ei, ok)).toBe(true);
for (const ko of ['', 'かく', 'う', 'eiga']) expect(kanjiReadingAccepts(ei, ko)).toBe(false);
// une lecture d'un mot « solo » est acceptée : 本 avec solo ほん → 'ほん' vrai
expect(checkWordReading(ashita, 'あした', words)).toBe('correct');
expect(checkWordReading(ashita, 'アシタ', words)).toBe('correct');
expect(checkWordReading(ashita, 'あす', words)).toBe('autre-lecture');   // 明日|あす existe
expect(checkWordReading(ashita, 'あさ', words)).toBe('faux');
expect(hasLatin('eiga')).toBe(true); expect(hasLatin('えいが')).toBe(false);
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter, relancer (`npm test -- kana` passe).
- [x] **Step 5 :** Commit.

### Task 6 : Chargement du contenu, apparition des mots, homophones

**Files:** Create `src/content/index.ts`, `src/domain/eligibility.ts`, tests associés

**Interfaces:**
- Produces:

```ts
export interface Selection { id: string; name: string; kanji: string[] }
export interface ContentIndex { levels: Level[]; kanji: Map<string, KanjiEntry>; words: Map<string, WordEntry>; strokes: Map<string, StrokeData> }
export function loadContent(): ContentIndex;     // import.meta.glob('./data/level-*.json') et strokes-*.json : aucun niveau en dur
export function eligibleWords(kanjiIds: ReadonlySet<string>, content: ContentIndex): WordEntry[];
export function toutKanji(selections: Selection[]): Set<string>;
export function scopeCards(kanjiIds: ReadonlySet<string>, content: ContentIndex, exercise: Exercise | 'all'): CardId[];
export function elementOf(card: CardId): { elementId: ElementId; exercise: Exercise };
export function needsMeaningHint(word: WordEntry, pool: WordEntry[]): boolean;
export function exampleWords(kanjiId: string, pool: WordEntry[]): WordEntry[];   // au plus 3
```

- [x] **Step 1 : Tests qui échouent**

```ts
expect(ids(eligibleWords(new Set(['映']), c))).not.toContain('映画|えいが');
expect(ids(eligibleWords(new Set(['映','画']), c))).toContain('映画|えいが');
expect(ids(eligibleWords(new Set(['食']), c))).toContain('食べる|たべる');
const tout = toutKanji([{ id:'a', name:'A', kanji:['映'] }, { id:'b', name:'B', kanji:['画'] }]);
expect(ids(eligibleWords(tout, c))).toContain('映画|えいが');
expect(scopeCards(new Set(['映']), c, 'all')).toEqual(['映#lecture','映#ecriture','映#kanji-kana']);
expect(scopeCards(new Set(['映','画']), c, 'kana-kanji')).toEqual(['映画|えいが#kana-kanji']);
expect(scopeCards(new Set(['inconnu']), c, 'all')).toEqual([]);                 // kanji retiré du contenu
expect(needsMeaningHint(kouenParc, [kouenParc, kouenConf])).toBe(true);
expect(needsMeaningHint(kouenParc, [kouenParc, eiga])).toBe(false);
// loadContent : un fichier level-3.json ajouté dans un dossier de fixtures apparaît dans levels sans changement de code
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter, relancer.
- [x] **Step 5 :** Commit.

### Task 7 : Calendrier

**Files:** Create `src/domain/day.ts`, `src/domain/scheduler.ts`, tests associés

**Interfaces:**
- Produces:

```ts
export function studyDay(now: Date): string;                 // 'AAAA-MM-JJ' local, la journée commence à 4 h
export type FsrsCard = import('ts-fsrs').Card;
export function emptyCard(now: Date): FsrsCard;
export function answer(card: FsrsCard, rating: Rating, now: Date): FsrsCard;
export function intervalLabels(card: FsrsCard, now: Date): Record<Rating, string>;
export function formatDelay(ms: number): string;
export function isLearning(card: FsrsCard): boolean;         // en apprentissage ou réapprentissage
```

- [x] **Step 1 : Tests qui échouent**

```ts
expect(studyDay(new Date(2026, 11, 5, 3, 59))).toBe('2026-12-04');
expect(studyDay(new Date(2026, 11, 5, 4, 0))).toBe('2026-12-05');
const c0 = emptyCard(now);
expect(+answer(c0, 'again', now).due - +now).toBe(60_000);
const c1 = answer(c0, 'good', now);  expect(+c1.due - +now).toBe(600_000); expect(isLearning(c1)).toBe(true);
const c2 = answer(c1, 'good', c1.due); expect(isLearning(c2)).toBe(false); expect(+c2.due - +c1.due).toBeGreaterThanOrEqual(86_400_000);
expect(isLearning(answer(c0, 'easy', now))).toBe(false);
// carte acquise ratée → réapprentissage à 10 min
const lapsed = answer(c2, 'again', c2.due); expect(+lapsed.due - +c2.due).toBe(600_000);
// trois « Correct » successifs à l'échéance → intervalles strictement croissants
expect(formatDelay(60_000)).toBe('1 min'); expect(formatDelay(600_000)).toBe('10 min');
expect(formatDelay(86_400_000)).toBe('1 j'); expect(formatDelay(60 * 86_400_000)).toBe('2 mois');
expect(formatDelay(-5_000)).toBe('1 min');                    // horloge reculée : jamais de délai négatif
// réponse donnée avec une date antérieure à la dernière révision → ne lève pas d'erreur
expect(intervalLabels(c0, now).again).toBe('1 min');
```

- [x] **Step 2–4 :** Lancer (ÉCHEC) ; implémenter avec `ts-fsrs` configuré aux valeurs des Global Constraints (vérifier dans la documentation de la version installée les noms des paramètres de paliers) ; relancer.
- [x] **Step 5 :** Commit.

### Task 8 : Files de séance et progression

**Files:** Create `src/domain/queue.ts`, `src/domain/freeReview.ts`, `src/domain/progress.ts`, tests associés

**Interfaces:**
- Consumes: Tâches 6 et 7.
- Produces:

```ts
export interface CardState { cardId: CardId; fsrs: FsrsCard; introducedOn: string | null; exposures: number }
export interface QueueInput { scope: CardId[]; states: Map<CardId, CardState>; now: Date; newPerDay: number;
                              introducedToday: CardId[] /* toute l'app */; content: ContentIndex }
export function buildCalendarQueue(i: QueueInput): { due: CardId[]; fresh: CardId[] };
export function pickNext(remaining: { due: CardId[]; fresh: CardId[] }, states: Map<CardId, CardState>, now: Date): CardId | null;
export function applyAnswer(state: CardState | undefined, cardId: CardId, rating: Rating, now: Date): CardState;      // calendrier
export function applyFreeAnswer(state: CardState | undefined, cardId: CardId, now: Date): CardState;                   // exposition seule
export function buildFreeQueue(scope: CardId[], states: Map<CardId, CardState>): CardId[];
export type KanjiStatus = 'jamais-vu' | 'en-apprentissage' | 'acquis';
export function kanjiStatus(kanjiId: string, states: Map<CardId, CardState>): KanjiStatus;
export function exposureOf(elementId: ElementId, states: Map<CardId, CardState>): number;
```

Règles que les tests ne suffisent pas à dire : une carte est « due » si elle est en (ré)apprentissage, ou si la journée d'étude de son échéance est aujourd'hui ou avant. `pickNext` sert dans l'ordre : apprentissage arrivé à échéance, révisions dues, nouvelles, puis apprentissage pas encore à échéance (la plus proche d'abord) ; `null` quand tout est vide. `fresh` est trié kanji avant mots, puis par niveau (N5 d'abord), puis dans l'ordre du contenu ; pour un élément, dans l'ordre de `KANJI_EXERCISES` / `WORD_EXERCISES`. `buildFreeQueue` trie par stabilité croissante, les cartes jamais introduites en tête.

- [x] **Step 1 : Tests qui échouent**

```ts
// quota : 30 cartes de lecture jamais introduites, newPerDay 20, 5 introduites aujourd'hui → fresh.length === 15
// un seul nouvel exercice par élément : scope = cartes de 映, 'all' → fresh === ['映#lecture']
// séance sur un seul exercice : scope = ['映#ecriture'] → fresh === ['映#ecriture']
// élément déjà introduit aujourd'hui (映#lecture dans introducedToday) → aucune autre carte de 映 dans fresh
// mot bloqué : '映画|えいが#lecture' absent tant que 映 et 画 n'ont pas chacun une carte introduite, présent ensuite
// ordre : les cartes de kanji précèdent celles de mots
// due : carte acquise à échéance hier → due ; demain → pas due ; carte en apprentissage → due
// trois semaines d'absence : 400 cartes à échéance → toutes dans due, aucune erreur
// état orphelin (carte absente du scope et du contenu) → ignoré, jamais renvoyé
// pickNext : apprentissage échu avant révision ; seules des cartes en attente → renvoie la plus proche ; rien → null
// applyAnswer sur carte neuve : introducedOn = studyDay(now), exposures 1
// applyFreeAnswer : exposures +1 ; fsrs et introducedOn inchangés ; sur carte inconnue : introducedOn reste null
// buildFreeQueue : jamais introduites d'abord, puis stabilité croissante
// kanjiStatus : aucune exposition → 'jamais-vu' ; vue seulement en révision libre → 'en-apprentissage' ;
//   toutes les cartes introduites à 21 j ou plus → 'acquis' ; une seule à 5 j → 'en-apprentissage'
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter, relancer.
- [x] **Step 5 :** Commit.

### Task 9 : Stockage, sauvegarde, restauration

**Files:** Create `src/storage/db.ts`, `repo.ts`, `backup.ts`, `src/domain/backupReminder.ts`, tests associés (avec `fake-indexeddb`)

**Interfaces:**
- Produces:

```ts
export interface Settings { newPerDay: number; tracingMode: 'live' | 'free'; leniency: number; showOutline: boolean; compareMode: 'side' | 'over' }
export const DEFAULT_SETTINGS: Settings;   // 20, 'live', 1.3, false, 'side'
export interface ReviewLog { cardId: CardId; at: number; rating: Rating | null; free: boolean; studyDay: string }
// repo.ts
listSelections(): Promise<Selection[]>; saveSelection(s: Selection): Promise<void>; deleteSelection(id: string): Promise<void>;
allStates(): Promise<Map<CardId, CardState>>; saveState(s: CardState, log: ReviewLog): Promise<void>;   // une seule transaction
introducedOn(day: string): Promise<CardId[]>;
getSettings(): Promise<Settings>; saveSettings(s: Settings): Promise<void>;
requestPersistence(): Promise<boolean>;    // navigator.storage.persist(), false si indisponible
// backup.ts
export interface BackupFile { app: 'app-kanji'; formatVersion: 1; exportedAt: string; selections: Selection[]; states: CardState[]; log: ReviewLog[]; settings: Settings }
exportBackup(): Promise<BackupFile>;       // enregistre aussi la date de dernière sauvegarde
importBackup(raw: unknown): Promise<void>; // remplace tout en une transaction ; lève BackupFormatError
export class BackupFormatError extends Error { reason: 'pas-une-sauvegarde' | 'version-trop-recente' | 'fichier-abime' }
// backupReminder.ts
shouldRemindBackup(i: { lastBackupAt: number | null; firstReviewAt: number | null; lastReviewAt: number | null; now: number }): boolean;
```

- [x] **Step 1 : Tests qui échouent**

```ts
// supprimer une sélection ne supprime aucun état de carte
// aller-retour : exportBackup → base vidée → importBackup → sélections, états, journal et réglages identiques
// importBackup({ app: 'autre' }) → BackupFormatError 'pas-une-sauvegarde', données en place intactes
// importBackup({ app:'app-kanji', formatVersion: 2, ... }) → 'version-trop-recente', données intactes
// importBackup avec states non-tableau ou JSON tronqué → 'fichier-abime', données intactes
// un état pour une carte inconnue du contenu est restauré tel quel (historique conservé)
// shouldRemindBackup : jamais sauvegardé, première révision il y a 15 j → true ; il y a 3 j → false ;
//   sauvegardé il y a 20 j avec révision depuis → true ; sans révision depuis → false ; aucune révision → false
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter, relancer.
- [x] **Step 5 :** Commit.

### Task 10 : Accueil et éditeur de sélection

**Files:** Create `src/ui/screens/Home.tsx`, `SelectionEditor.tsx`, `src/ui/useAppData.ts`, `e2e/selections.spec.ts`

**Interfaces:**
- Consumes: Tâches 6, 8, 9.
- Produces: routes par ancre `#` (accueil), `#selection-<id>`, `#lancer-<id>` (`tout` pour « Tout ») ; `useAppData()` qui expose contenu, sélections, états et réglages.

- [x] **Step 1 : Tests e2e qui échouent**

```ts
// première ouverture : « Mes sélections », ligne « Tout » présente, bouton « Nouvelle sélection »
// créer « Cours septembre » en cochant 日 本 映 画 → la ligne apparaît avec « 0 dues · N nouv. »
// « Tout cocher » sur N5 coche 79 kanji
// l'éditeur montre l'état de chaque kanji (« jamais vu ») et son exposition (0)
// renommer, retirer un kanji, supprimer la sélection → l'accueil se met à jour ; « Tout » ne peut être ni modifiée ni supprimée
// deux sélections {映} et {画} : « Tout » compte les cartes du mot 映画, aucune des deux sélections ne les compte
// recharger la page : les sélections sont toujours là
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter (compteurs via `buildCalendarQueue` ; appeler `requestPersistence()` à la création de la première sélection), relancer.
- [x] **Step 5 :** Commit.

### Task 11 : Déroulé de séance, exercices « lecture » et « rappel »

**Files:** Create `src/ui/screens/Launcher.tsx`, `Session.tsx`, `src/ui/cards/RatingBar.tsx`, `CardLecture.tsx`, `CardRappel.tsx`, `CardBack.tsx`, `e2e/session.spec.ts`

**Interfaces:**
- Produces: `<RatingBar labels={Record<Rating,string>} suggested?={Rating} allowed?={Rating[]} onRate={(r: Rating) => void} />` ; `<CardBack element pool />` (lectures, sens, décomposition d'un mot, jusqu'à trois mots d'exemple pour un kanji, mots « solo ») ; `Session` prend `{ selectionId, exercise, free }` et choisit le composant de carte par exercice (les trois autres arrivent aux Tâches 12 et 13).

- [x] **Step 1 : Tests e2e qui échouent** (horloge pilotée par `page.clock`)

```ts
// lanceur : choix « Lecture », « Rappel », « Écriture », « Kanji → kana », « Kana → kanji », « Tous mélangés »
// carte de lecture 日 : recto « 日 » seul ; « Montrer » révèle sens, lectures on et kun
// les quatre boutons portent leur délai : « À revoir 1 min », « Correct 10 min »
// « À revoir » : la même carte revient dans la séance ; deux « Correct » : elle n'y revient plus
// fin de séance : écran « Séance terminée » avec le bouton « Réviser quand même »
// le lendemain (horloge +1 j) : la carte acquise la veille est de nouveau due
// quota : avec 20 par jour, une 21e nouvelle carte n'est pas servie ; « Tout » et une sélection partagent le quota
// révision libre : la date de prochaine révision d'une carte n'a pas changé après la séance, son exposition a augmenté
// rappel : recto = sens français ; verso = le mot et sa décomposition « 映 projeter + 画 image »
// séance interrompue (rechargement en cours de route) : les réponses déjà données sont conservées
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter, relancer.
- [x] **Step 5 :** Commit.

### Task 12 : Exercice « kanji → kana »

**Files:** Create `src/ui/cards/CardKanjiKana.tsx`, `src/ui/KeyboardHelp.tsx`, `e2e/typed.spec.ts`

- [x] **Step 1 : Tests e2e qui échouent**

```ts
// 映画 + « えいが » : « Juste », boutons Difficile / Correct / Facile seulement
// 映画 + « えいか » : bonne réponse affiché, un seul bouton « Continuer », la carte est notée À revoir et revient
// kanji 映 + « うつる » : juste ; les autres lectures sont listées ensuite
// 明日 (あした attendu) + « あす » : message « autre lecture, on attend celle qui veut dire … », nouvelle saisie, pas de faute comptée
// champ vide : « Valider » inactif
// « eiga » : aucune faute comptée, l'aide « Activer le clavier japonais » s'ouvre
// l'aide clavier s'affiche d'elle-même à la première carte de cet exercice, une seule fois
// le champ a lang="ja", autocapitalize="off", autocorrect="off"
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter avec `kanjiReadingAccepts`, `checkWordReading`, `hasLatin`, relancer.
- [x] **Step 5 :** Commit.

### Task 13 : Exercices de tracé « écriture » et « kana → kanji »

**Files:** Create `src/ui/cards/CardEcriture.tsx`, `CardKanaKanji.tsx`, `e2e/tracing-cards.spec.ts` ; Delete `src/ui/screens/TracingLab.tsx`

- [x] **Step 1 : Tests e2e qui échouent**

```ts
// écriture 日, correction en direct, sans erreur : « Correct » est présélectionné ; avec 2 erreurs : « Difficile » ; l'utilisateur peut choisir autre chose
// écriture en tracé libre : après « Valider », comparaison côte à côte, puis les quatre boutons
// kana → kanji 映画 : recto « えいが » ; on trace 映 puis 画 ; indicateur 1/2 puis 2/2
// 食べる : seul 食 se trace, « べる » est affiché à sa place
// homophones : dans une sélection contenant 公園 et 講演, le recto montre le sens français ; avec 公園 seul, il ne le montre pas
// (note : 公園 / 講演 ne sont pas dans le contenu N5–N4 ; les homophones sont testés avec 切る / 着る, きる)
// dans « Tout », le sens apparaît dès que l'homophone existe dans une autre sélection
// le réglage de variante, de tolérance et de contour est respecté
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter avec les composants de la Tâche 2, relancer.
- [x] **Step 5 :** Commit.

### Task 14 : Réglages, sauvegarde, à propos, aide à l'installation

**Files:** Create `src/ui/screens/Settings.tsx`, `Backup.tsx`, `About.tsx`, `InstallHelp.tsx`, `e2e/settings-backup.spec.ts`

- [x] **Step 1 : Tests e2e qui échouent**

```ts
// réglages : les cinq réglages montrent les défauts (20, correction en direct, 1,3, contour masqué, côte à côte) et persistent après rechargement
// « Sauvegarder » produit un fichier « app-kanji-AAAA-MM-JJ.json » dont le contenu se relit en BackupFile
// « Restaurer » demande confirmation (« remplace toutes les données ») puis restaure ; annuler ne change rien
// restaurer un fichier quelconque : message « Ce fichier n'est pas une sauvegarde de l'app », données intactes
// rappel de sauvegarde visible sur l'accueil après 15 jours de révisions sans sauvegarde, disparaît après « Sauvegarder »
// « À propos » cite KANJIDIC (EDRDG, CC BY-SA 4.0), kanji-data, open-anki-jlpt-decks, les listes JLPT de J. Waller, animCJK / hanzi-writer-data-jp et leurs licences
// aide à l'installation : étapes Safari iPhone et Chrome Android ; masquée quand l'app tourne déjà installée
```

- [x] **Step 2–4 :** Lancer (ÉCHEC) ; implémenter. Le fichier est remis par la feuille de partage quand `navigator.canShare({ files })` est vrai, sinon par téléchargement. Relancer.
- [x] **Step 5 :** Commit.

### Task 15 : Hors-ligne complet et mises à jour

**Files:** Modify `vite.config.ts`, `src/main.tsx`, `src/storage/db.ts` ; Create `e2e/offline-journey.spec.ts`, `e2e/update.spec.ts`

- [x] **Step 1 : Tests e2e qui échouent**

```ts
// parcours complet hors ligne : installer le cache, couper le réseau, créer une sélection, faire une séance de chaque exercice, sauvegarder → aucune requête échouée
// tous les fichiers de contenu et de tracés N5/N4 sont dans le cache après la première visite
// mise à jour : servir une version 2 du build ; à la visite suivante la version 1 tourne encore, au lancement d'après c'est la version 2 ; sélections et états intacts
// migration : une base au schéma précédent s'ouvre avec le nouveau code sans perte (test Vitest avec fake-indexeddb)
// stockage indisponible (IndexedDB refusé) : écran d'explication, pas de page blanche
```

- [x] **Step 2–4 :** Lancer (ÉCHEC), implémenter, relancer.
- [x] **Step 5 :** Commit.

### Task 16 : Vérification finale et remise

- [x] **Step 1 :** `npm test && npm run build && npm run e2e -- --trace off` → tout passe. Relancer la preuve N3 de la Tâche 3.
- [x] **Step 2 :** Rejouer les e2e sur un profil Android (`devices['Pixel 7']`) ; noter les écarts.
- [ ] **Step 3 :** Revue de la branche entière avec `superpowers:requesting-code-review`, spec en main.
- [ ] **Step 4 :** Déployer. Écrire dans le README : comment ajouter un niveau, comment corriger une traduction, et la liste d'essais à faire sur téléphone.
- [ ] **Step 5 :** Remettre au porteur du projet la liste de ce qui n'a pas pu être vérifié sans appareil : installation sur l'écran d'accueil iPhone, tracé au doigt, clavier japonais, feuille de partage pour la sauvegarde vers iCloud Drive, persistance des données après plusieurs jours, et tout Android réel.
