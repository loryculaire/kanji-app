# Kanji

Application web installable (PWA) de révision de kanji japonais, entièrement en français, qui fonctionne hors ligne sur iPhone (Safari) et Android (Chrome). Elle couvre les cinq niveaux JLPT, de N5 à N1 (2 278 kanji, 5 753 mots).

On compose des **sélections** de kanji, puis on révise par séances. Un calendrier de répétition espacée (FSRS) décide quelles cartes reviennent : 20 nouvelles cartes par jour par défaut, paliers d'apprentissage de 1 puis 10 minutes, rétention visée 0,9, changement de journée à 4 h. Cinq exercices :

- **Lecture** : on voit le kanji ou le mot, on se donne sens et lecture de tête, puis on se note (À revoir, Difficile, Correct, Facile).
- **Rappel** : on voit le sens français d'un mot, on retrouve le mot de tête.
- **Écriture** : on voit le sens et les lectures d'un kanji, on le trace au doigt.
- **Kanji → kana** : on tape la lecture au clavier japonais.
- **Kana → kanji** : on voit la lecture d'un mot, on trace ses kanji.

Le tracé existe en deux variantes (réglage) : correction en direct, ou tracé libre puis comparaison avec le modèle (côte à côte ou superposé). Tout tient dans l'app : aucune requête réseau à l'exécution hors des fichiers de l'app, pas de CDN, pas de télémétrie. Spécification : `docs/spec.md`.

## Commandes

- `npm install` : installe les dépendances (Node 22).
- `npm run dev` : serveur de développement.
- `npm test` : tests unitaires (Vitest).
- `npm run build` : vérification des types puis construction dans `dist/`.
- `npm run preview` : sert `dist/` sous `/kanji-app/`.
- `npm run e2e -- --trace off` : tests de bout en bout (Playwright ; construit puis lance `vite preview`). Deux profils : `iphone` (iPhone 13) et `android` (Pixel 7), tous deux sur Chromium. Un seul profil : `npm run e2e -- --project=android --trace off`.
- `npm run content:fetch` et `npm run content:build` : pipeline de contenu (voir plus bas).

Sur un clone neuf, installer une fois le Chromium de Playwright : `npx playwright install chromium` (téléchargement depuis les serveurs de Playwright). Si Playwright ne trouve pas son Chromium ou si ce téléchargement est impossible, définir `PW_CHROMIUM_PATH` avec le chemin d'un Chromium déjà installé.

Le test `e2e/essais-telephone.spec.ts` rejoue le parcours du premier jour de `docs/essais-telephone.md` : si un libellé ou un compteur de l'app change, ce test échoue tant que le document n'est pas mis à jour avec lui.

## Publier

Un push sur `main` lance `.github/workflows/deploy.yml` : `npm ci`, `npm test`, `npm run build`, puis publication de `dist/` sur GitHub Pages (aucun secret requis). L'app est servie sous `/kanji-app/`. Prérequis, une seule fois : dans les réglages du dépôt, Pages, source « GitHub Actions ». Le workflow peut aussi être lancé à la main (`workflow_dispatch`).

Mises à jour côté utilisateur : l'app cherche une nouvelle version à chaque ouverture et à chaque retour au premier plan (quand il y a du réseau) et la télécharge en arrière-plan. La nouvelle version n'est appliquée (activation puis rechargement de la page) que lorsque l'accueil est affiché ; ailleurs (séance, éditeur, réglages, sauvegarde), elle attend le retour à l'accueil ou le lancement suivant. Si l'app est ouverte dans plusieurs onglets, chacun ne se recharge qu'en revenant à son accueil. Les données sont dans IndexedDB et ne sont pas touchées. L'identifiant de version est affiché dans « À propos » (voir `src/ui/updates.ts`).

## Où sont les données de l'utilisateur

Tout reste dans le téléphone, dans la base IndexedDB `app-kanji` du navigateur, attachée à l'adresse de l'app : sélections, état de chaque carte, journal des réponses, réglages. Rien n'est envoyé nulle part. Conséquences : désinstaller l'app ou vider les données du site efface tout ; sur iPhone, l'app installée sur l'écran d'accueil peut avoir un stockage séparé de Safari (installer avant de créer ses sélections, ou passer par une sauvegarde puis une restauration) ; Safari peut purger les données d'un site resté longtemps inutilisé. Tant que l'app tourne dans le navigateur, l'accueil le rappelle par un encadré « Installe l'app sur l'écran d'accueil » (masquable pour la visite en cours). À chaque démarrage où il y a des données, et après une restauration, l'app demande au navigateur un stockage persistant (`navigator.storage.persist()`), souvent accordé seulement une fois l'app installée.

Sauvegarde : écran « Sauvegarde », bouton « Sauvegarder », qui crée un fichier `app-kanji-AAAA-MM-JJ.json` remis par la feuille de partage du téléphone (à ranger par exemple dans iCloud Drive avec l'app Fichiers). Un partage abouti marque la sauvegarde comme faite. Si le partage échoue, le fichier est téléchargé à la place ; « Télécharger le fichier » fait de même. Après un téléchargement, l'app ne peut pas savoir si le fichier a vraiment été enregistré : elle demande « Le fichier est-il bien enregistré ? » ; « Oui, je l'ai » marque la sauvegarde, « Non » ne marque rien et propose de réessayer ou « Copier le contenu » (à coller dans un fichier texte, qui ne marque rien non plus). L'écran de secours (erreur inattendue) suit la même logique. « Restaurer » lit un tel fichier (`.json`, ou `.txt` pour un contenu collé), demande confirmation, puis remplace toutes les données de l'app. Un fichier invalide ou trop récent est refusé sans rien modifier. L'accueil rappelle de sauvegarder quand la dernière sauvegarde a plus de 14 jours.

## Contenu (kanji, mots, tracés)

Outil en ligne de commande, indépendant de l'interface (`tools/content/`).

- `npm run content:fetch` : télécharge les sources aux commits figés dans `content/sources.lock.json`, vers `content/sources/` (ignoré par git).
- `npm run content:build -- --levels 5,4,3,2,1` : écrit `src/content/data/level-N.json` et `strokes-N.json`. Sort en code 1, sans rien écrire, s'il manque du français (`content/fr/level-N.json`, absent = vide) ou un tracé, si le français est invalide (entrée vide, plus de 3 sens, sens de plus de 6 mots) ou s'il contient un identifiant absent du contenu.
- `--draft <dossier>` : écrit dans ce dossier, tolère le français manquant et produit `todo-level-N.json` (sens anglais d'origine, par identifiant).

Niveau d'un kanji : `jlpt_new` de la source ; à défaut, repli sans ambiguïté sur l'ancien classement (`jlpt_old` 4 → N5, 3 → N4) ; `content/level-overrides.json` (`{ "kanji": { "<caractère>": <niveau> } }`, 66 kanji courants sans niveau dans la source y sont classés : niveau du mot le plus facile qui les contient, N3 au plus tôt pour les kanji hors des anciens niveaux 3 et 4) prime sur le reste.
Corrections de source : `content/word-corrections.json` (tableau de `{ "from": "forme|lecture", "to": "forme|lecture", "note": "…" }`) réécrit les entrées mal orthographiées de la source avant le filtrage par kanji et le dédoublonnage (forme, lecture et kanji recalculés ; si la cible existe déjà, les deux entrées fusionnent au niveau le plus facile). Une correction dont le `from` n'existe dans aucun deck N1 à N5 fait échouer la construction. Corrections actuelles : 下る|さがる → 下がる, 楽む → 楽しむ, お金持ち|かねもち → お金持ち|おかねもち, 答 → 答え, 真中 → 真ん中, 終る → 終わる, 曲る → 曲がる, 落る → 落ちる, 落す → 落とす, « 回る、回す » → 回る, « 生ける, 活ける » → 生ける, 日日 → 日にち. Par ailleurs, la source donne à une vingtaine de noms la lecture de leur verbe en する (運動 → うんどうする) : la construction retire ce する quand la forme écrite ne le porte pas.

Un mot est écarté s'il est écrit en kana seuls, ou « bloqué » : par un kanji d'un niveau JLPT non chargé (`blockedByLevel`), ou par un kanji sans aucun niveau, même après repli (`blockedNoLevel`, à traiter via les surcharges).

### Listes de manuels

`src/content/books.ts` décrit des listes de kanji par leçon (aujourd'hui « 漢字たまご 初級 », leçons 1 à 15). Chaque livre devient un onglet de l'éditeur de sélection, à côté des niveaux JLPT ; un test vérifie que chaque kanji existe dans le contenu. Dans l'éditeur, glisser le doigt à l'horizontale (ou après un appui long) coche ou décoche les cases traversées.

### Chiffres pour `--levels 5,4,3,2,1`

| | N5 | N4 | N3 | N2 | N1 | Total |
|---|---|---|---|---|---|---|
| Kanji | 86 | 176 | 417 | 367 | 1 232 | 2 278 |
| Mots (hors mots d'un seul kanji) | 405 | 447 | 1 524 | 1 269 | 2 108 | 5 753 |

Mots d'un seul kanji, rattachés à leur kanji : 853. Mots en kana seuls, exclus : 1 191. Mots bloqués par un kanji sans niveau JLPT (kanji rares, souvent absents des données de tracé) : 195. Tracés manquants : 0. Lignes CSV écartées pour lecture vide : 2. Le precache pèse environ 8 Mo (3,3 Mo compressés), dont 6,5 Mo de tracés.

### Ajouter ou refaire un niveau JLPT

Le niveau est un paramètre du pipeline ; l'app charge tout fichier `src/content/data/level-N.json` présent (et le `strokes-N.json` correspondant), sans modification du code. Pas à pas, tel que fait pour N3, N2 et N1 (exemple avec N3) :

1. `npm run content:fetch` : télécharge les sources aux commits figés (un accès à raw.githubusercontent.com suffit).
2. `npm run content:build -- --levels 5,4,3 --draft /tmp/draft` : écrit un brouillon hors du dépôt et affiche le rapport (kanji, mots, tracés manquants, français manquant). Toujours lister **tous** les niveaux déjà chargés, plus le nouveau : charger N3 débloque des mots de N5 et N4, et ces mots ont aussi besoin de français.
3. Ouvrir `/tmp/draft/todo-level-3.json` (et `todo-level-5.json`, `todo-level-4.json`) : pour chaque identifiant, les sens anglais d'origine. Les identifiants sont le caractère pour un kanji (`映`) et `forme|lecture` pour un mot (`映画|えいが`).
4. Rédiger `content/fr/level-3.json`, de la forme `{ "kanji": { "映": ["refléter", "projeter"] }, "words": { "映画|えいが": ["film"] } }`. Règles (vérifiées par la construction) : un à trois sens par entrée, le plus courant d'abord ; six mots au plus par sens ; aucune entrée vide ; sens courts, en minuscules, sans article superflu ; verbes à l'infinitif ; pour un mot d'un seul kanji, le sens du mot et non celui du kanji ; aucun identifiant absent du contenu. Pour les mots de N5 et N4 qui viennent d'être débloqués, ajouter leurs entrées dans `content/fr/level-5.json` et `content/fr/level-4.json`. Un fichier absent compte comme vide.
5. `npm run content:build -- --levels 5,4,3` : écrit `src/content/data/level-N.json` et `strokes-N.json`. Il sort en code 1, sans rien écrire, tant qu'il manque du français ou un tracé : la liste des identifiants manquants est affichée, reprendre à l'étape 4.
6. Traiter les mots « sans niveau » (kanji sans niveau JLPT dans la source) si on veut les garder : voir « Corriger » plus bas.
7. `npm test`, `npm run build`, `npm run e2e -- --trace off`, puis committer les fichiers de `content/fr/` et de `src/content/data/`, et pousser sur `main`. Les sélections et l'historique existants ne sont pas touchés ; le nouveau niveau apparaît dans l'éditeur de sélection.

Les cinq niveaux sont chargés ; ces étapes servent à refaire un niveau après un changement de source.

### Corriger une traduction ou une graphie

- Traduction française : modifier l'entrée dans `content/fr/level-N.json`, relancer `npm run content:build -- --levels 5,4,3,2,1`, committer `content/fr` et `src/content/data`.
- Graphie ou lecture erronée de la source : ajouter `{ "from": "forme|lecture", "to": "forme|lecture", "note": "pourquoi" }` à `content/word-corrections.json`, puis reconstruire. Attention, l'identifiant d'un mot change avec sa graphie : les cartes déjà révisées sous l'ancien identifiant ne suivent pas.
- Niveau d'un kanji sans niveau ou mal classé : `content/level-overrides.json`, par exemple `{ "kanji": { "碗": 3 } }`, puis reconstruire.

## Sources et licences

Kanji, lectures, sens (KANJIDIC2, EDRDG, CC BY-SA 4.0), niveaux JLPT (listes de Jonathan Waller, CC BY), vocabulaire (open-anki-jlpt-decks, MIT), kanji-data (MIT) et tracés (hanzi-writer-data-jp, dérivé d'animCJK ; Arphic Public License et LGPL) : détail, versions figées et liens dans `NOTICE.md`, repris par l'écran « À propos » de l'app. Le contenu dérivé, traductions françaises comprises, est partagé sous CC BY-SA 4.0.

Textes de licence fournis : `licenses/` (Arphic Public License, LGPL et notice d'animCJK, recopiés tels quels depuis le paquet `hanzi-writer-data-jp` ; `bibliotheques.txt`, licences des bibliothèques incluses dans l'app : React, Dexie, ts-fsrs, Hanzi Writer, Workbox, Vite). Les mêmes fichiers sont dans `public/licences/`, donc dans l'app, lisibles hors ligne depuis « À propos ». Après une montée de version d'une bibliothèque : `npm run licences:build` (un test échoue tant que ces fichiers ne sont pas à jour).

## Essais sur téléphone

La liste des essais à faire à la main sur un vrai téléphone est dans `docs/essais-telephone.md`.
