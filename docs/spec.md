# App de révision de kanji – spec de conception

Date : 2026-12-05 · Statut : approuvée · Nom de travail : « app kanji »

Les passages marqués **[choix de conception]** sont des décisions prises par le rédacteur,
pas des demandes explicites du porteur du projet. Tout le reste vient de l'interview.

## 1. Intention

le porteur du projet apprend le japonais en cours et révise avec Anki. Deux manques motivent cette app :

1. Anki n'est pas utilisable hors ligne sur son iPhone.
2. Anki n'a pas d'exercice de tracé des kanji au doigt.

L'app doit donc faire ce qu'Anki fait bien (répétition espacée, quatre niveaux de
difficulté, cartes ratées revues dans la même séance), fonctionner entièrement sans
réseau sur iPhone et Android, et ajouter l'écriture des kanji au doigt. Elle doit pouvoir
être partagée avec une autre personne par un simple lien.

## 2. Objectifs, hors périmètre, à éviter

**Objectifs de la première version**

- Réviser les kanji JLPT N5 et N4 et les mots formés à partir d'eux.
- Choisir kanji par kanji ce qu'on révise (ceux vus en cours), dans plusieurs sélections nommées.
- Cinq exercices (section 5), chacun avec son propre historique.
- Calendrier de révision à la manière d'Anki, plus révision libre.
- Tracé au doigt avec deux variantes au choix.
- Fonctionnement complet hors ligne après installation.
- Sauvegarde et restauration des données par fichier.
- Ajout de niveaux (N3, N2, N1) sans modifier le code de l'app.

**Hors périmètre**

- Comptes, serveur, synchronisation entre appareils.
- Publication sur l'App Store ou le Play Store.
- Notifications de rappel.
- Cartes créées par l'utilisateur, import de paquets Anki.
- Saisie en romaji (on utilise le clavier japonais du téléphone).
- Détection des kanji qui se ressemblent, graphiques de statistiques, audio.
- Contenu N3 et au-delà : hors de la première version, mais livré depuis (5 décembre 2026). L'app
  couvre les cinq niveaux, de N5 à N1.

**À éviter absolument**

- Une fonction de révision qui dépend du réseau.
- Une mise à jour de l'app ou du contenu qui efface ou désaligne les scores.
- Une zone de tracé qui se bloque : on doit toujours pouvoir continuer ou passer la carte.
- Un contenu câblé sur N5/N4 qui rendrait l'ajout de N3 coûteux.

## 3. Vocabulaire

| Terme | Sens |
|---|---|
| Kanji | Un caractère d'une liste JLPT chargée. |
| Mot | Un mot de vocabulaire JLPT écrit avec au moins un kanji. |
| Élément | Un kanji ou un mot. |
| Exercice | Une façon d'interroger un élément (section 5). |
| Carte | Un couple (élément, exercice). C'est la carte qui porte l'historique et la date de prochaine révision. |
| Sélection | Un ensemble nommé de kanji choisis par l'utilisateur. |
| « Tout » | Sélection automatique : l'union des kanji de toutes les sélections. |
| Séance | Une session de révision lancée sur une sélection. |
| Révision libre | Séance hors calendrier, qui ne modifie pas les dates de révision. |
| Exposition | Nombre de fois où une carte d'un élément a reçu une réponse, séances libres comprises. |

le porteur du projet disait « session » pour ce qui s'appelle ici « sélection ».

## 4. Contenu

### 4.1 Kanji

Pour chaque kanji : le caractère, son niveau JLPT, ses sens en français, ses lectures on
et kun, ses données de tracé (traits dans l'ordre).

### 4.2 Mots

Les mots sont dérivés des kanji, l'utilisateur ne les choisit pas. Exemple : 映画 (えいが,
film) = 映 (projeter) + 画 (image). Pour chaque mot : sa forme écrite, sa lecture en kana,
son sens en français, son niveau JLPT, la liste de ses kanji.

Un mot fait partie du contenu si :

- il figure dans la liste de vocabulaire JLPT d'un niveau chargé ;
- il contient au moins un kanji ;
- tous ses kanji appartiennent à une liste de kanji chargée.

Les kana dans un mot ne comptent pas : 食べる ne dépend que de 食. **[choix de conception]**
Les mots écrits uniquement en kana sont exclus.

**Mots d'un seul kanji.** Un mot qui s'écrit avec un kanji seul et rien d'autre (本 ほん
« livre », 山 やま « montagne ») n'est pas un élément séparé : il ferait doublon avec le
kanji. Il est rattaché à son kanji, dont le verso indique « seul : ほん, livre ». Un mot
d'un kanji suivi de kana (食べる) reste un mot à part entière. Décision du porteur du projet, choisie
aussi parce qu'elle est réversible : ajouter ces mots plus tard est simple, les retirer
une fois qu'ils ont un historique ne l'est pas.

### 4.3 Quand un mot apparaît

- **Dans une sélection** : quand tous ses kanji sont dans cette sélection.
- **Dans « Tout »** : quand tous ses kanji sont dans au moins une sélection, pas forcément la même.

Un mot n'a qu'un seul historique, quel que soit l'endroit où il est révisé. Idem pour un
kanji présent dans plusieurs sélections.

### 4.4 Fabrication du contenu

Le contenu est produit par un script à partir de sources libres, puis embarqué dans l'app.
Le niveau JLPT est un paramètre du script.

| Donnée | Source | Licence |
|---|---|---|
| Kanji, lectures, sens français | KANJIDIC2 (EDRDG) | CC BY-SA 4.0 |
| Mots, lectures, sens | JMdict (EDRDG) | CC BY-SA 4.0 |
| Appartenance aux niveaux JLPT | listes non officielles de référence (Jonathan Waller, tanos.co.uk) | CC BY |
| Tracés | hanzi-writer-data-jp (issu d'animCJK), ~2 950 caractères | Arphic PL / LGPL |

Il n'existe plus de listes JLPT officielles depuis 2010 ; celles-ci font référence.

**Mise à jour au moment du plan.** Les serveurs d'origine de ces dictionnaires ne sont pas
joignables depuis l'environnement de construction. Le plan passe par deux dépôts GitHub
qui redistribuent les mêmes données (kanji issus de KANJIDIC, vocabulaire issu des listes
JLPT de référence), en anglais. Tout le français est donc rédigé par le constructeur.

**Français.** Le français des dictionnaires est correct pour les kanji, incomplet pour les
mots. Chaque niveau a donc un fichier de traductions françaises relues, rangé dans le
dépôt et modifiable à la main, qui prime sur les dictionnaires. Le script signale tout
élément sans français et la construction échoue tant qu'il en reste pour un niveau livré.
La relecture N5 et N4 (environ 250 kanji et 1 500 mots) fait partie de la première version.

- C'est le constructeur qui rédige et relit ce français, à partir des dictionnaires. le porteur du projet
  ne valide pas ligne par ligne : il corrige le fichier au fil de l'usage quand une
  traduction le gêne.
- **[choix de conception]** Le fichier contient une entrée pour chaque élément du niveau,
  pas seulement les corrections, pour que la relecture soit vérifiable.
- **[choix de conception]** Une entrée est courte : un à trois sens, chacun de quelques
  mots, le plus courant en premier.

**Identifiants stables. [choix de conception]** Un kanji est identifié par son caractère,
un mot par sa forme écrite et sa lecture, une carte par l'élément et l'exercice. Régénérer
le contenu ne change jamais ces identifiants. Si un élément disparaît du contenu, son
historique est conservé et simplement masqué.

**Preuve d'extensibilité.** Pendant la construction, le script est lancé une fois sur N3
pour vérifier que l'ajout d'un niveau fonctionne de bout en bout. Les
niveaux N3, N2 et N1 ont ensuite été livrés en entier (voir `README.md`).

**Mentions.** Un écran « À propos » crédite les sources et leurs licences.

**Point à vérifier par le constructeur.** L'environnement de construction filtre le réseau
(un CDN a été refusé pendant le prototype, npm fonctionne). Les sources devront être
récupérées par un canal autorisé puis versionnées dans le dépôt ou régénérables. Tout kanji
N5/N4 sans données de tracé doit faire échouer la construction.

## 5. Exercices

| Exercice | S'applique à | On voit | On répond | Correction |
|---|---|---|---|---|
| Lecture | kanji, mots | l'élément en japonais | de tête : sens français et lecture | auto-évaluation |
| Rappel | mots | le sens français | de tête : le mot en japonais | auto-évaluation |
| Écriture | kanji | sens français et lectures | on trace le kanji | selon la variante de tracé |
| Kanji → kana | kanji, mots | l'élément en japonais | on tape la lecture au clavier japonais | automatique |
| Kana → kanji | mots | la lecture en kana | on trace chaque kanji, l'un après l'autre | selon la variante de tracé |

Un kanji a donc trois cartes (lecture, écriture, kanji → kana) et un mot quatre (lecture,
rappel, kanji → kana, kana → kanji).

**Verso.** Après la réponse, la carte montre tout : l'élément, ses lectures, son sens. Pour
un mot, la décomposition (映 projeter + 画 image). **[choix de conception]** Pour un kanji,
jusqu'à trois mots d'exemple parmi ceux de la sélection en cours.

**Kanji → kana.**

- Pour un mot : la lecture exacte est attendue.
- Pour un kanji seul : n'importe laquelle de ses lectures est acceptée ; les autres sont montrées ensuite.
- **[choix de conception]** Hiragana et katakana sont équivalents à la saisie. Pour une
  lecture kun avec terminaison (た.べる), « た » et « たべる » sont tous deux acceptés.
- **[choix de conception]** Quand une même forme écrite a plusieurs lectures présentes dans
  le contenu (明日 : あした et あす), chacune reste un mot distinct, mais taper l'autre
  lecture n'est pas une faute : l'app le signale et redemande la lecture attendue, en
  affichant le sens français pour les départager.
- Réponse juste : on note la difficulté (Difficile, Correct, Facile). Réponse fausse : la
  bonne réponse s'affiche et la carte est comptée « À revoir » d'office.
- Pas de conversion romaji. À la première utilisation, un message explique comment activer
  le clavier japonais sur le téléphone.

**Kana → kanji.**

- Les kanji du mot se tracent un par un, dans l'ordre, avec un indicateur de progression.
  Les kana du mot (comme べる dans 食べる) sont donnés.
- **Homophones.** Si un autre mot de la sélection en cours a la même lecture (こうえん : 公園
  et 講演), le sens français s'affiche sous les kana. Sinon, rien. Dans « Tout », la
  comparaison porte sur tous les mots de « Tout ».

## 6. Tracé

Deux variantes, au choix dans les réglages, validées sur prototype par le porteur du projet.

**Correction en direct.** On trace trait par trait, dans l'ordre. Un trait juste se cale sur
le modèle, un trait faux s'efface et compte comme une erreur.

- Tolérance par défaut : 1,3 (échelle du composant de tracé, où 1,0 est son réglage d'origine). Réglable.
- Contour gris du kanji : masqué par défaut. Réglable.
- Indice automatique après 3 erreurs sur un même trait, et bouton « montrer le trait suivant ».
- À la fin, l'app propose une note que l'utilisateur peut changer. **[choix de conception]**
  0 erreur : Correct ; 1 ou 2 : Difficile ; 3 et plus, ou indice utilisé : À revoir.

**Dessin des traits.** Par défaut, les traits affichés sont ceux de la police choisie dans « Police des kanji » : le
glyphe est découpé en traits d'après les lignes médianes (`src/domain/fontStrokes.ts`). L'ordre et la correction
viennent toujours des données de tracé. Un glyphe qui n'a pas les mêmes traits que ces données est dessiné au trait
régulier, à l'épaisseur de la police.

**Tracé libre puis modèle.** On dessine sans contrainte, avec « annuler le trait » et
« effacer ». Après validation, le modèle s'affiche côte à côte avec le dessin (défaut) ou
superposé, avec un bouton pour rejouer l'ordre des traits et le nombre de traits de chaque
côté. L'utilisateur se note lui-même. Pour un mot, on valide chaque kanji puis on compare
l'ensemble.

**Robustesse (exigence).** Sur le prototype, la correction en direct se bloquait parfois sur
iPhone jusqu'à ce qu'on change d'onglet et qu'on revienne ; la cause n'est pas identifiée
(piste : geste interrompu par le système et jamais terminé côté composant). La zone de
tracé doit se remettre seule d'un geste interrompu, ne jamais faire défiler ou zoomer la
page, et offrir « recommencer » en permanence. À vérifier sur un vrai iPhone avant de
considérer le tracé comme terminé.

Le prototype est dans `docs/prototype-trace/` (`template.html`, assemblé par `build.js`). Il est jetable : il sert de référence pour
le ressenti, pas de base de code.

## 7. Calendrier de révision

Reprise du fonctionnement d'Anki.

- Quatre boutons : À revoir, Difficile, Correct, Facile, chacun affichant le délai avant la
  prochaine présentation.
- Une carte nouvelle ou ratée repasse dans la même séance à quelques minutes d'écart
  jusqu'à être acquise.
- Une carte acquise suit des intervalles en jours qui s'allongent à chaque réussite et se
  raccourcissent après un échec.
- Les intervalles sont calculés par FSRS, l'algorithme actuel d'Anki.
- Nouvelles cartes : 20 par jour par défaut, réglable. le porteur du projet a relevé le défaut de 10 à 20
  en apprenant que le quota compte des cartes (trois par kanji, quatre par mot) et non des
  kanji.

**[choix de conception]**, alignés sur les défauts d'Anki :

- Paliers d'apprentissage 1 min puis 10 min ; réapprentissage 10 min ; rétention visée 90 %.
- La journée change à 4 h du matin, heure locale.
- Le quota de nouvelles cartes est global à l'app, pas par sélection, puisque les
  historiques sont partagés. Il compte des cartes, pas des éléments, comme dans Anki.
- Au plus une nouvelle carte par élément et par jour, pour ne pas découvrir 映 en lecture et
  en écriture dans la même séance.
- Ordre d'introduction pour un élément : lecture d'abord, puis les autres exercices. Cet
  ordre ne joue que parmi les exercices que la séance peut servir : une séance lancée sur
  « écriture » seule introduit directement des cartes d'écriture.
- Un mot ne peut être introduit que lorsque chacun de ses kanji a au moins une carte déjà
  introduite. À priorité égale, les kanji passent avant les mots.
- « Introduite » veut dire : a reçu au moins une réponse dans une séance du calendrier.
- S'il ne reste que des cartes en attente de leur palier de 10 min, elles sont présentées
  en avance plutôt que de faire attendre.

**Lancer une séance.** On choisit une sélection (ou « Tout »), puis un exercice ou « tous
mélangés ». La séance sert les cartes dues et les nouvelles du jour pour ce périmètre, et
se termine quand il n'y en a plus.

**Révision libre.** Quand rien n'est dû, ou à la demande, on peut réviser quand même une
sélection. Ces réponses comptent dans l'exposition mais ne modifient ni les intervalles ni
les dates. Une carte notée « À revoir » revient dans la même séance libre.

**[choix de conception]** pour la révision libre :

- On choisit la sélection et l'exercice comme pour une séance normale.
- Elle couvre toutes les cartes du périmètre, y compris celles jamais introduites : le but
  est de pouvoir bachoter avant un cours des kanji que le quota n'a pas encore servis.
- Une carte jamais introduite vue en révision libre reste « nouvelle » pour le calendrier.
- La séance fait un passage sur chaque carte, les moins bien connues d'abord, puis repasse
  les « À revoir » jusqu'à ce qu'il n'en reste plus. On peut l'arrêter à tout moment.

## 8. Sélections et progression

- On crée une sélection en cochant des kanji dans les listes par niveau, avec « tout cocher »
  par niveau. On la nomme. On peut en avoir plusieurs, les modifier, les supprimer.
- Retirer un kanji d'une sélection ou supprimer une sélection n'efface aucun historique.
- « Tout » existe toujours et ne se modifie pas directement.
- Dans les listes, chaque kanji affiche son état (jamais vu, en apprentissage, acquis) et
  son exposition. **[choix de conception]** « Jamais vu » : exposition nulle. « Acquis » :
  au moins une carte introduite, et toutes ses cartes introduites ont un intervalle d'au
  moins 21 jours, comme les cartes « matures » d'Anki. « En apprentissage » : le reste.
- L'accueil liste les sélections avec, pour chacune, le nombre de cartes dues et de nouvelles.

```
┌──────────────────────────────┐
│ Mes sélections               │
│                              │
│ Tout              12 dues · 20 nouv. │
│ Cours sept.–oct.   8 dues ·  6 nouv. │
│ Chapitre 7         4 dues ·  4 nouv. │
│                              │
│ [+ Nouvelle sélection]       │
│                              │
│ Réglages · Sauvegarde        │
└──────────────────────────────┘
```

## 9. Hors ligne, installation, partage

- L'app est une application web installable. On l'ouvre par un lien, puis « Ajouter à
  l'écran d'accueil ». Un écran explique le geste sur iPhone (Safari) et sur Android.
- Tout le contenu et le code sont mis en cache à l'installation. Aucune requête réseau
  n'est nécessaire ensuite.
- Avec du réseau, l'app récupère en arrière-plan une nouvelle version (code ou contenu) et
  l'applique au lancement suivant. Les données de l'utilisateur sont conservées et migrées
  si leur format change.
- Chaque personne a ses propres données sur son téléphone.
- Interface en français.
- Cibles : Safari sur iPhone et Chrome sur Android, versions courantes.

**Hébergement.** L'app vit dans un dépôt GitHub public dédié, distinct du dépôt actuel (qui
est privé et contient d'autres notes), et elle est servie par GitHub Pages. Décision du porteur du projet.

- Les données de l'utilisateur sont attachées à l'adresse du site : cette adresse doit être
  définitive avant tout usage réel. En changer oblige à sauvegarder, réinstaller, restaurer.
- Le dépôt étant public, rien de personnel n'y est versionné.
- La création du dépôt et l'activation de Pages demandent une action du porteur du projet ; à prévoir
  comme première étape du plan.

**Essais sur appareil.** Le constructeur ne peut pas toucher un vrai téléphone. Le tracé
est donc construit en premier et mis en ligne tôt, pour que le porteur du projet l'essaie sur son iPhone.
Un simulateur iPhone sur le Mac du porteur du projet peut compléter (vrai moteur Safari, installation,
hors-ligne) mais ne remplace pas le doigt pour le blocage du tracé. Aucun testeur Android
n'est identifié : Android est vérifié en émulation Chrome uniquement, à dire clairement à
la livraison.

## 10. Données et sauvegarde

- Sélections, historiques des cartes, journal des réponses et réglages sont stockés dans
  le téléphone. L'app demande au navigateur de rendre ce stockage persistant.
- **Sauvegarder** produit un fichier contenant toutes les données, que l'utilisateur range
  où il veut (iCloud Drive via l'app Fichiers sur iPhone). **Restaurer** relit un tel fichier.
- La sauvegarde iCloud automatique n'est pas possible pour une app web ; c'est assumé.
- **[choix de conception]** Restaurer remplace les données présentes, après confirmation,
  sans tentative de fusion. Le fichier porte un numéro de version de format.
- **[choix de conception]** L'app rappelle de sauvegarder quand la dernière sauvegarde date
  de plus de 14 jours et que des révisions ont eu lieu depuis.

## 11. Réglages

| Réglage | Défaut |
|---|---|
| Nouvelles cartes par jour | 20 |
| Variante de tracé | correction en direct |
| Tolérance du tracé | 1,3 |
| Contour gris visible | non |
| Comparaison après tracé libre | côte à côte |

Un aperçu accompagne « Police des kanji » et « Style des kanji à tracer » : un kanji comme sur les cartes, et le même à
tracer du doigt, sans rien noter. Il reste visible pendant qu'on parcourt ces deux listes.

**[choix de conception]** La variante de tracé par défaut est la correction en direct ; le porteur du projet
a demandé les deux sans désigner de défaut.

## 12. Approches envisagées

| Approche | Pour | Contre | Décision |
|---|---|---|---|
| App native iOS et Android | notifications, sauvegarde iCloud automatique | compte Apple payant, partage par stores ou TestFlight, deux publications, non testable dans l'environnement de construction | écartée |
| App web installable avec serveur | synchronisation possible | rien dans le besoin ne demande un serveur ; fragilise le hors-ligne | écartée |
| **App web installable, tout dans le téléphone** | partage par lien, hors-ligne complet, identique sur iPhone et Android, testable | pas de store, pas de notifications fiables sur iPhone, sauvegarde manuelle | **retenue** par le porteur du projet |

## 13. Laissé au constructeur

Recommandations du rédacteur, non imposées : TypeScript, React et Vite avec un plugin PWA,
IndexedDB (Dexie) pour le stockage, `ts-fsrs` pour le calendrier, `hanzi-writer` pour le
tracé, Vitest et Playwright pour les tests.

Libre : organisation du code et du dépôt, format interne du contenu embarqué, apparence
détaillée des écrans, formulations, format exact du fichier de sauvegarde, stratégie de
mise à jour du cache.

Attendus de test :

- La logique pure est testée automatiquement : calendrier, quota et ordre d'introduction,
  règles d'apparition des mots (sélection et « Tout »), règle des homophones, validation des
  lectures tapées, sauvegarde puis restauration.
- Le hors-ligne est vérifié en coupant le réseau après installation.
- Le tracé est vérifié au doigt sur un vrai iPhone.
