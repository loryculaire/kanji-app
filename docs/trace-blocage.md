# Blocage du tracé en correction en direct (prototype) : enquête

Symptôme rapporté sur iPhone, prototype `docs/prototype-trace/template.html` : la zone de tracé en
correction en direct devenait parfois inerte jusqu'à un changement d'onglet.

**Conclusion honnête : la cause exacte du cas vu sur iPhone n'a pas été reproduite.** Aucun vrai
iPhone n'était disponible : les essais tournent sous Playwright, Chromium avec profil iPhone 13
(tactile émulé par CDP `Input.dispatchTouchEvent`). Un défaut réel de hanzi-writer, qui colle à la
piste de la spec (« geste interrompu par le système et jamais terminé »), a été reproduit et corrigé.
Il reste à confirmer sur un vrai iPhone qu'il explique bien le symptôme.

## Ce que fait hanzi-writer 3.7.3 (lecture du code, `dist/index.esm.js`)

- Écoute `mousedown`/`touchstart` et `mousemove`/`touchmove` sur son `<svg>`, et `mouseup`/`touchend`
  sur `document`. **Il n'écoute ni `touchcancel`, ni `pointercancel`, ni `blur`, ni `visibilitychange`.**
  Ces écouteurs globaux ne sont jamais retirés (il n'y a pas de `destroy`).
- `Quiz.startUserStroke` : `if (this._userStroke) return this.endUserStroke();`. Si un trait est
  resté ouvert, le toucher suivant **ne commence pas de trait** : il ferme et note l'ancien, puis
  les `touchmove` de ce geste ne dessinent rien (aucun trait en cours) et son `touchend` ne fait rien.
- Le quiz devient inactif (`_isActive = false`) une fois le kanji fini : tout geste est ignoré.
- Le chargement (`setCharacter` → `_withDataPromise`) et `quiz()` sont asynchrones (une microtâche
  avec un chargeur synchrone). Le tracé de l'encre est synchrone ; seules les animations (trait
  validé qui apparaît, encre qui s'efface, surlignages) passent par `requestAnimationFrame`.

## Hypothèses testées

| # | Hypothèse | Essai | Résultat |
|---|-----------|-------|----------|
| H1 | Geste annulé par le système (`touchcancel`, sans `touchend`) : trait laissé ouvert | `touchstart`, 2 `touchmove`, `touchcancel`, puis un trait juste, sur le prototype et sur hanzi-writer seul | **Reproduit.** Le trait juste suivant ne laisse aucune encre et compte comme une erreur (« Trait 1 / 4 · raté (1 erreur) ») : il n'a servi qu'à fermer le trait fantôme. Le geste d'après passe. Si le système annule de façon répétée, un geste sur deux est perdu et compte comme une erreur : la zone paraît inerte. |
| H2 | Appli mise en arrière-plan (ou changement d'onglet du navigateur) en plein trait | `touchstart`, `touchmove`, `visibilitychange`, puis `touchend` | Le trait interrompu est noté au `touchend` (une erreur de plus). Même mécanisme que H1 quand iOS n'envoie pas la fin du geste. |
| H3 | `requestAnimationFrame` qui ne tourne plus (iOS peut le suspendre ou le ralentir) | `requestAnimationFrame` remplacé par une fonction qui ne fait rien, avant le chargement du prototype | **Ne reproduit pas l'inertie.** Les traits sont toujours notés (« Trait 2 / 4 », puis « 3 / 4 ») ; seules les animations sont figées. |
| H4 | Kanji fini, zone affichée mais quiz inactif, boutons de note sous le pli | Prototype : 日 tracé en entier, viewport 390×664 | **Reproduit en partie.** La zone ignore tout geste, seule la petite mention grise « Terminé » le signale, et les boutons de note commencent à 624 px sur 664 (en grande partie hors écran, davantage avec les barres de Safari). Changer d'onglet A/B relance le kanji. Plausible si « onglet » voulait dire les onglets du prototype ; non confirmé. |
| H5 | Deuxième doigt (paume, pouce) pendant un trait | Deux points tactiles simultanés | Le second `touchstart` ferme et note le trait en cours. Le geste suivant passe. Pas d'inertie durable. |
| H6 | Anciennes instances du prototype jamais détruites (une par kanji) | Lecture du code | Leurs écouteurs `touchend` sur `document` restent, mais n'agissent sur rien (aucun trait en cours). Fuite sans effet visible. |
| H7 | `setTimeout(nextChar, 900)` du prototype qui part après « Recommencer » ou un changement d'onglet | Lecture du code | Peut sauter un kanji ; ne bloque pas. |

Aucune de ces pistes ne donne seule une zone inerte *jusqu'au changement d'onglet*. Ce qui colle le
mieux : H1/H2 (un geste perdu à chaque interruption, plus facile à rencontrer sur iPhone, où le
système annule des touchers à chaque geste de bord d'écran, notification ou appel) et H4.

## Protections mises en place (`src/ui/tracing/hanziAdapter.ts`, `TracingLive.tsx`, `TracingFree.tsx`)

1. **Abandon du trait en cours** sur `touchcancel`, `pointercancel`, `blur`, `pagehide` et
   `visibilitychange`. Le trait est ramené à un seul point puis fermé : hanzi-writer l'efface alors
   sans le noter (chemin prévu par la bibliothèque pour les traits d'un seul point). Le seul accès
   aux internes de hanzi-writer (`_quiz._userStroke`) se trouve dans l'adaptateur, et la version
   est épinglée exactement.
2. **Filet de sécurité indépendant des événements d'annulation** : un `touchstart` en phase de
   capture sur la zone, avec un seul doigt à l'écran, abandonne d'abord tout trait resté ouvert.
   Ainsi, même si iOS n'envoie aucun `touchcancel`, un nouveau geste n'est jamais avalé. Vérifié
   séparément : avec ce seul filet (sans écouter `touchcancel`), le test du geste annulé passe.
3. Instance hanzi-writer **neuve** par kanji et par « Recommencer » (tolérance et contour figés
   pour la carte ; les erreurs déjà commises restent comptées ; un trait ouvert est abandonné avant le
   clic ; la zone suit les changements de taille par `viewBox`, sans recréer l'instance) ; chaque instance vit dans son propre nœud. À la destruction : quiz annulé, animations
   arrêtées, nœud retiré, et écouteurs `mouseup`/`touchend` de hanzi-writer retirés de `document`
   (relevés pendant le constructeur, puisque la bibliothèque ne les retire jamais). « Recommencer » est
   toujours disponible, même en plein trait ou après la fin, et fait la même chose qu'un changement
   d'onglet du prototype.
4. Aucun minuteur ne survit : le délai avant `onDone` est annulé au démontage et par « Recommencer ».
5. Zone en `touch-action: none`, `-webkit-touch-callout: none`, `user-select: none` ; hanzi-writer
   appelle `preventDefault` sur `touchstart` et `touchmove`.
6. Cartes de séance (le labo `#lab` a été retiré à la Tâche 13) : une fois le kanji ou le mot fini, la
   zone laisse place au résultat et aux boutons de note, en haut de la carte (piste H4). La zone est
   dimensionnée par la mise en page (flex en `100dvh`, requêtes de conteneur) pour que ses commandes
   tiennent sur l'écran, et « Je ne sais pas » (modèle montré,
   « À revoir » proposé) reste toujours disponible si le tracé ne répond plus.
7. Tracé libre : mêmes abandons, et `preventDefault` sur `touchstart`. Ce dernier point corrige un
   défaut constaté sous Chromium : un bouton (« Annuler le trait ») touché tout de suite après un
   trait ne recevait pas de `click`.

Les tests e2e `geste annulé par le système…` et `mise en arrière-plan en plein trait…` échouent
quand on désactive l'abandon du trait, et passent avec.

## À vérifier sur iPhone

Tracer longtemps dans une séance « Écriture » puis « Kana → kanji » (les deux variantes, choisies dans les réglages ;
un mot de plusieurs kanji compris), en provoquant des interruptions :
glisser depuis le haut (centre de notifications) ou depuis le bord gauche en plein trait, passer
à une autre appli puis revenir, poser un deuxième doigt. Le trait suivant doit toujours être pris en
compte. Si la zone se bloque encore, noter le moment (en plein mot ? après « Terminé » ? après une
interruption ?) : cela départagera les hypothèses restantes.
