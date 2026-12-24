# Essais à faire sur un vrai téléphone

Cette liste sert à vérifier à la main ce qu'un ordinateur ne sait pas vérifier : installation sur l'écran d'accueil, tracé au doigt, clavier japonais, partage de fichier, conservation des données. Pas besoin d'être développeur : on suit les étapes dans l'ordre, on coche, et on note ce qui ne va pas.

Avant de commencer :

- Prévois une trentaine de minutes, et un second jour pour l'essai 12.
- Les essais 13 à 17 (affichage, éditeur, aide) prennent une quinzaine de minutes de plus. Ils sont à la fin pour ne pas changer les numéros, mais n'attends pas le lendemain : fais-les quand tu veux après l'essai 5.
- Garde un papier ou un fichier de notes. Pour chaque problème, écris : l'appareil (modèle), la version d'iOS ou d'Android, ce que tu faisais (le geste), l'écran, et ce que tu as vu à la place de ce qui était attendu.
- Fais l'essai sur l'iPhone d'abord (Safari), puis sur Android (Chrome) si tu en as un. Les essais marqués « iPhone » ou « Android » ne concernent que l'un des deux.
- Adresse de l'app : `https://<compte>.github.io/kanji-app/` (remplace `<compte>` par le nom du compte GitHub qui publie l'app).

## 1. Ouvrir le lien

- [ ] Ouvre l'adresse de l'app dans Safari (iPhone) ou Chrome (Android).
  - On doit voir : un écran titré « Mes sélections », avec une ligne « Tout » et le bouton « Nouvelle sélection ». Le compteur de « Tout » affiche « 0 dues · 0 nouv. » tant qu'aucune sélection n'existe. Aucun message d'erreur.
  - Au-dessus de la liste, un encadré « Bienvenue » avec trois étapes et le lien « Comment ça marche, en détail ». Il disparaît dès que tu as une sélection (essai 4).
  - Sous le bouton, un encadré « Installe l'app sur l'écran d'accueil. » explique que, dans le navigateur, les révisions peuvent être effacées et ne suivront pas dans l'app installée. Touche « Comment faire » : les étapes pour iPhone et Android s'affichent. Touche « Masquer » : l'encadré disparaît jusqu'au prochain lancement.
- [ ] Touche « Réglages », puis « Retour ».
  - On doit voir : l'écran « Réglages » (nouvelles cartes par jour 20, apparence, police des kanji, style des kanji à tracer, variante de tracé, tolérance 1,3, contour gris, comparaison), puis l'accueil.
- [ ] Touche « Sauvegarde » puis « Retour », et « À propos » depuis les réglages.
  - On doit voir : l'écran « Sauvegarde » (avec « Dernière sauvegarde : jamais »), et l'écran « À propos » avec les sources, la partie « Bibliothèques incluses dans l'app » et la ligne « Version de l'app : … ».
- [ ] Dans « À propos », touche « Texte de l'Arphic Public License », puis reviens en arrière (geste retour, ou bouton retour d'Android).
  - On doit voir : le texte anglais de la licence (« ARPHIC PUBLIC LICENSE »), puis de nouveau « À propos ». Refais-le en mode avion à l'essai 3 : le texte doit s'afficher aussi sans réseau. Si, dans l'app installée sur iPhone, tu ne peux pas revenir en arrière, note-le : ferme l'app et rouvre-la.
- [ ] Laisse l'app ouverte une minute avec du réseau : c'est ce qui permet de la garder pour le hors ligne.

## 2. Installer sur l'écran d'accueil

L'encadré de l'accueil (« Comment faire ») et celui des « Réglages » (« Installer sur l'écran d'accueil ») rappellent les étapes ci-dessous. Ils disparaissent une fois l'app installée.

### iPhone, Safari

- [ ] Dans Safari, touche le bouton Partager (le carré avec une flèche vers le haut).
- [ ] Fais défiler la liste, touche « Sur l'écran d'accueil », puis « Ajouter ».
  - On doit voir : une icône « Kanji » sur l'écran d'accueil.
- [ ] Ferme Safari, puis ouvre l'app par son icône.
  - On doit voir : l'app en plein écran, sans la barre d'adresse de Safari, titrée « Mes sélections ». Rien n'est caché sous l'encoche en haut ni sous la barre en bas de l'écran.
- [ ] Attention : l'app installée peut avoir un stockage séparé de celui de Safari. Si tu avais déjà créé des sélections dans Safari, elles n'apparaissent pas : c'est normal, installe d'abord et crée tes sélections ensuite (ou passe par l'essai 10).
- [ ] Vérifie que l'encadré « Installe l'app sur l'écran d'accueil. » n'est plus sur l'accueil, et que celui des « Réglages » (« Installer sur l'écran d'accueil ») n'est plus affiché.

### Android, Chrome

- [ ] Dans Chrome, touche le menu (les trois points en haut à droite).
- [ ] Touche « Installer l'application » (ou « Ajouter à l'écran d'accueil »), puis confirme.
  - On doit voir : une icône « Kanji » sur l'écran d'accueil.
- [ ] Ouvre l'app par son icône.
  - On doit voir : l'app en plein écran, sans barre d'adresse, titrée « Mes sélections », sans l'encadré d'installation.

## 3. Couper le réseau et relancer

- [ ] Ferme complètement l'app (iPhone : glisse depuis le bas de l'écran et pousse l'app vers le haut ; Android : vue des applications récentes, balaie l'app).
- [ ] Active le mode avion (coupe aussi le Wi-Fi).
- [ ] Rouvre l'app par son icône.
  - On doit voir : l'app s'ouvre normalement et affiche « Mes sélections ». Aucune page blanche, aucun « Vous n'êtes pas connecté à Internet ».
- [ ] Touche « Réglages » puis « À propos ».
  - On doit voir : les écrans s'affichent. Laisse le mode avion pour les essais 4 à 8 : tout doit marcher sans réseau, y compris les tracés.

## 4. Créer une sélection

- [ ] Touche « Nouvelle sélection ».
  - On doit voir : un champ « Nom » et la liste des kanji par niveau (N5 à N1), chacun marqué « jamais vu ». Le bouton « Enregistrer » est inactif tant que rien n'est coché, avec le message « Coche au moins un kanji pour enregistrer. ».
- [ ] Coche un kanji, puis touche « Enregistrer » sans donner de nom.
  - On doit voir : le message « Donne un nom à la sélection. », rien n'est enregistré.
- [ ] Donne le nom « Essai », puis touche « Tout cocher » dans le niveau N5, et « Enregistrer ».
  - On doit voir : avant d'enregistrer, « 86 kanji cochés ». Puis retour à l'accueil, avec une ligne « Essai » et le compteur « 0 dues · 20 nouv. » (20 nouvelles cartes par jour, réglage par défaut). La ligne « Tout » affiche aussi « 0 dues · 20 nouv. ».
- [ ] Touche « Modifier » à côté de « Essai », décoche un kanji, enregistre.
  - On doit voir : « 85 kanji cochés » avant d'enregistrer, puis, à l'accueil, toujours « 0 dues · 20 nouv. ».

## 5. Une séance de chaque exercice

Touche la ligne « Essai » : l'écran de lancement, titré « Essai », propose « Exercice » avec les choix « Lecture », « Rappel », « Écriture », « Kanji → kana », « Kana → kanji », « Tous mélangés », puis « Commencer », « Réviser quand même » et « Retour ». Le compteur sous les choix dépend de l'exercice choisi. Pendant une séance, « Arrêter » (en haut à droite) ramène à l'accueil.

Comment marche le calendrier, pour comprendre ce qui suit : l'app présente au plus 20 nouvelles cartes par jour, tous exercices confondus ; un mot n'arrive qu'une fois tous ses kanji vus. Le premier jour, une séance « Lecture » prend donc les 20 nouvelles cartes du jour, et les autres exercices n'ont plus rien de neuf : « Commencer » est grisé, avec une explication. On utilise alors « Réviser quand même » (révision libre) : les cartes défilent sans toucher au calendrier, et les délais n'apparaissent pas sous les notes. Ce n'est pas une panne.

### Avant de commencer

- [ ] Choisis « Rappel », puis « Kana → kanji ».
  - On doit voir : « Rien à réviser pour l'instant. », « Commencer » grisé, et l'explication « Les mots arrivent une fois tous leurs kanji vus dans un autre exercice (par exemple « Lecture »). « Réviser quand même » permet de s'entraîner tout de suite, sans toucher au calendrier. »

### Lecture (séance du calendrier, jusqu'au bout)

- [ ] Choisis « Lecture » : le compteur affiche « 0 dues · 20 nouv. ». Touche « Commencer ».
  - On doit voir : un kanji en grand, et le bouton « Montrer ».
- [ ] Touche « Montrer ».
  - On doit voir : le verso (sens, lectures, exemples) et quatre boutons « À revoir », « Difficile », « Correct », « Facile », chacun avec un délai (pour une carte neuve : « 1 min », « 6 min », « 10 min », « 8 j »).
- [ ] À la première carte, touche « À revoir ». Ensuite, pour aller vite, touche « Facile » à chaque carte (tu peux essayer « Correct » ou « Difficile » sur quelques-unes : la carte revient alors plus tard dans la même séance).
  - On doit voir : la carte suivante à chaque note ; la carte notée « À revoir » revient avant la fin. Il y a 20 kanji, donc au moins 21 réponses (21 si tu n'as touché que « À revoir » une fois puis « Facile »).
  - À la fin : « Séance terminée », le nombre de réponses (par exemple « 21 réponses »), et les boutons « Réviser quand même » et « Accueil ». Touche « Accueil » : la ligne « Essai » affiche « 0 dues · 0 nouv. ».

### Plus rien de neuf aujourd'hui

- [ ] Touche « Essai », puis choisis tour à tour chaque exercice.
  - On doit voir, pour chacun : « Rien à réviser pour l'instant. », « Commencer » grisé, et l'explication « Les 20 nouvelles cartes du jour sont déjà prises (réglage « Nouvelles cartes par jour ») : les suivantes arrivent demain. « Réviser quand même » permet de s'entraîner tout de suite, sans toucher au calendrier. ». Pour la suite de l'essai, on utilise « Réviser quand même ». Fais trois ou quatre cartes par exercice, puis « Arrêter ».

### Écriture au doigt, correction en direct (réglage par défaut)

- [ ] Choisis « Écriture », touche « Réviser quand même ».
  - On doit voir : le titre « Essai · Écriture · libre », le sens et les lectures d'un kanji, une zone de tracé avec « Trait 1 / N », et les boutons « Montrer le trait suivant », « Recommencer » et « Je ne sais pas ». La page ne défile pas pendant que tu traces.
- [ ] Trace le kanji trait par trait, du bon côté et dans le bon sens. Fais exprès une erreur sur un trait.
  - On doit voir : un trait juste reste dessiné ; un trait faux est refusé (et compté). Après le dernier trait : « Terminé : N erreur(s) · note proposée : … » et les quatre notes, avec la note proposée mise en avant (en révision libre, sans délai sous les notes).
- [ ] Sur une autre carte, touche « Montrer le trait suivant » (indice), puis « Recommencer ».
  - On doit voir : le trait suivant s'anime ; « Recommencer » efface le dessin et repart de zéro. À l'arrivée, « indice utilisé » apparaît dans le résumé.
- [ ] Sur une autre carte, touche « Je ne sais pas ».
  - On doit voir : « Modèle montré · note proposée : À revoir » et le modèle du kanji.

### Écriture au doigt, tracé libre puis modèle

- [ ] Va dans « Réglages » et choisis « Tracé libre puis modèle » (variante de tracé), puis « Retour ».
- [ ] Refais « Écriture » avec « Réviser quand même ».
  - On doit voir : une zone de tracé, « Trace librement, puis valide », et les boutons « Annuler le trait », « Effacer » et « Valider ». Aucun trait n'est corrigé pendant que tu dessines.
- [ ] Dessine, puis touche « Annuler le trait » : le dernier trait disparaît. Touche « Effacer » : tout disparaît. Redessine, puis « Valider ».
  - On doit voir : « Compare avec le modèle, puis note-toi. », ton dessin et le modèle, des boutons « Côte à côte » et « Superposé » qui changent l'affichage, « Ordre des traits », et les quatre notes.
- [ ] Remets « Correction en direct » dans les réglages si tu préfères.

### Rappel

- [ ] Choisis « Rappel », « Réviser quand même ».
  - On doit voir : un sens en français. Après « Montrer », le mot en japonais, sa lecture, sa décomposition en kanji, et les quatre notes.

### Kanji → kana, au clavier japonais

- [ ] Si le clavier japonais n'est pas installé : à la première carte, l'app affiche « Activer le clavier japonais » avec les étapes (iPhone : Réglages, Général, Clavier, Claviers, Ajouter un clavier, puis Japonais, Kana ou Romaji ; Android : Réglages, Système, Langues et saisie, Clavier à l'écran, Gboard, Langues, puis Japonais). « Fermer l'aide » la referme, un bouton « Aide clavier » la rouvre. Ensuite, touche le globe du clavier pour passer au japonais.
- [ ] Choisis « Kanji → kana », « Réviser quand même ».
  - On doit voir : « Lecture en kana ? », un kanji ou un mot, un champ de saisie avec le clavier ouvert, et un bouton « Valider » (inactif tant que le champ est vide).
- [ ] Tape la bonne lecture en hiragana avec le clavier japonais, convertis si le clavier propose des suggestions, puis touche « Valider » (ou la touche de validation du clavier).
  - On doit voir : « Juste » puis les notes « Difficile », « Correct », « Facile ».
- [ ] À une autre carte, tape une mauvaise lecture.
  - On doit voir : « Faux : tu as tapé « … » », la bonne lecture, et un bouton « Continuer » (la carte reviendra plus tard dans la révision).
- [ ] À une autre carte, tape des lettres latines (par exemple « eiga »).
  - On doit voir : « Ce sont des lettres latines : passe au clavier japonais. », et l'aide clavier s'ouvre ; aucune faute comptée.
- [ ] À une autre carte, tape un kanji (par exemple le mot lui-même).
  - On doit voir : « Tape la lecture en hiragana. », aucune faute comptée.
- [ ] Si tu tombes sur 明日 (ou 一日, 開く, 止める, 空く) : son sens est écrit sous le mot, car la même écriture a deux lectures.

### Kana → kanji

- [ ] Choisis « Kana → kanji », « Réviser quand même ».
  - On doit voir : la lecture d'un mot en kana, avec une case vide par kanji à tracer, et la zone de tracé. Pour un mot de plusieurs kanji : « Kanji 1/2 », etc.
- [ ] Trace chaque kanji l'un après l'autre.
  - On doit voir : la case du kanji tracé se remplit, puis le résumé et les notes comme pour « Écriture ».

### Mélange

- [ ] Choisis « Tous mélangés », « Réviser quand même » : on doit voir le titre « Essai · Tous mélangés · libre », et se succéder des cartes de plusieurs exercices. Termine par « Arrêter ».

## 6. Le cas « le tracé ne répond plus »

Ce problème a été vu une fois sur un prototype et n'a pas pu être reproduit (voir `docs/trace-blocage.md`). On le surveille pendant tous les essais de tracé.

- [ ] Pendant les révisions « Écriture » et « Kana → kanji » de l'essai 5, fais volontairement ceci : trace un trait, change d'application puis reviens ; commence un trait et lâche le doigt hors de la zone ; tourne l'écran ; verrouille puis déverrouille le téléphone en pleine carte ; fais un geste de balayage depuis le bord de l'écran.
  - On doit voir : le tracé continue de répondre au doigt après chacun de ces gestes (au pire, « Recommencer » ou « Effacer » le remet d'aplomb).
- [ ] iPhone : dans « Écriture », commence un trait et, sans lever ce doigt, pose un deuxième doigt sur la zone. Lève tout, puis trace le trait suivant normalement.
  - On doit voir : ce nouveau trait laisse de l'encre et il est corrigé comme d'habitude. Le trait gêné par le deuxième doigt peut compter comme une erreur : c'est normal.
- [ ] iPhone : au milieu d'un trait, fais glisser un autre doigt depuis le haut de l'écran (centre de notifications), referme, puis trace un trait juste. Refais-le avec un glissement depuis le bord gauche.
  - On doit voir : le trait juste est pris en compte du premier coup, sans qu'il faille le tracer deux fois.
- [ ] iPhone : refais ces deux gestes dans « Kana → kanji », sur un mot de plusieurs kanji (« Kanji 1/2 »), au premier kanji puis au deuxième. Refais-les ensuite avec la variante « Tracé libre puis modèle » (« Réglages »).
  - On doit voir : la même chose. En tracé libre, le trait interrompu peut rester ou disparaître, mais le suivant se dessine toujours.
- [ ] Si le tracé ne répond plus, note exactement :
  1. l'appareil (par exemple « iPhone 13 ») et la version d'iOS (Réglages, Général, Informations) ou d'Android ;
  2. le navigateur (Safari, Chrome) ou « app installée sur l'écran d'accueil » ;
  3. le geste qui a précédé le blocage (par exemple « changé d'appli puis revenu », « trait commencé hors de la zone ») ;
  4. l'écran : exercice (Écriture ou Kana → kanji), variante de tracé (correction en direct ou tracé libre), numéro de la carte dans la séance, si on était au premier ou à un autre kanji du mot, et si c'était en plein kanji ou juste après « Terminé » ;
  5. ce qui reste possible : les boutons répondent-ils ? « Recommencer » ou « Effacer » débloquent-ils ? Fermer l'app complètement débloque-t-il ?
  6. si possible, une vidéo de l'écran.

## 7. Sauvegarde vers iCloud Drive, puis restauration

- [ ] Touche « Sauvegarde », puis « Sauvegarder ».
  - On doit voir : la feuille de partage du téléphone, avec un fichier `app-kanji-AAAA-MM-JJ.json`. Sur Android, Chrome peut refuser de partager ce fichier : il est alors téléchargé (voir plus bas).
- [ ] iPhone : choisis « Enregistrer dans Fichiers », puis iCloud Drive, et enregistre. Android : choisis Drive ou un dossier du téléphone.
  - On doit voir : de retour dans l'app, « Sauvegarde remise : app-kanji-….json. Range-la où tu veux, par exemple dans iCloud Drive. » et « Dernière sauvegarde : » avec la date du jour.
- [ ] Si le fichier a été téléchargé au lieu d'être partagé (message « Le partage n'a pas fonctionné : le fichier … a été téléchargé à la place. » ou « Le fichier … a été téléchargé. ») : l'app demande « Le fichier est-il bien enregistré ? ». Va vérifier dans l'app Fichiers (iPhone) ou Téléchargements (Android).
  - S'il y est, touche « Oui, je l'ai » : on doit voir « Sauvegarde enregistrée : app-kanji-….json… » et la date du jour après « Dernière sauvegarde : ».
  - S'il n'y est pas, touche « Non » : on doit voir « La sauvegarde n'est pas marquée comme faite. Réessaie « Sauvegarder » ou « Télécharger le fichier », ou « Copier le contenu » puis colle-le dans un fichier texte. », et la date de dernière sauvegarde inchangée. Note-le dans tes remarques (appareil, navigateur ou app installée).
- [ ] Vérifie dans l'app Fichiers que le fichier est bien dans iCloud Drive.
- [ ] Touche « Télécharger le fichier ».
  - On doit voir : « Le fichier app-kanji-….json a été téléchargé. » et la question « Le fichier est-il bien enregistré ? ». Réponds selon ce que tu trouves dans Fichiers ou Téléchargements.
- [ ] Refais « Sauvegarder » et ferme la feuille de partage sans rien enregistrer.
  - On doit voir : « Partage annulé : la sauvegarde n'a pas été enregistrée. » et la date de dernière sauvegarde inchangée.
- [ ] Modifie les données : crée une sélection « À supprimer », fais une carte de plus (« Réviser quand même » suffit).
- [ ] Touche « Restaurer », choisis le fichier sauvegardé.
  - On doit voir : une confirmation « Restaurer remplace toutes les données de l'app… » avec le nombre de sélections et de cartes du fichier, et les boutons « Remplacer mes données » et « Annuler ».
- [ ] Touche « Remplacer mes données ».
  - On doit voir : « Sauvegarde restaurée : N sélections, N cartes. ». À l'accueil, la sélection « À supprimer » n'existe plus et « Essai » est comme avant.
- [ ] Essaie « Restaurer » avec un fichier qui n'est pas une sauvegarde (une photo, par exemple).
  - On doit voir : un message d'erreur (« Ce fichier n'est pas une sauvegarde de l'app… »), les données ne changent pas.

## 8. Mode avion : tout est encore là

- [ ] Toujours en mode avion, refais quelques cartes (« Réviser quand même ») et une sauvegarde (« Sauvegarder » vers Fichiers, sur le téléphone).
  - On doit voir : tout marche comme avec du réseau. Désactive ensuite le mode avion.

## 9. Fermer l'app complètement

- [ ] Ferme l'app (balayage dans la vue des applications récentes), attends dix secondes, rouvre-la.
  - On doit voir : les sélections et les compteurs sont comme avant la fermeture.

## 10. Safari et app installée (iPhone)

- [ ] Ouvre le lien dans Safari, puis l'app installée. Regarde si les sélections sont les mêmes.
  - On doit voir : soit les mêmes, soit des données séparées (c'est possible sur iPhone). Si elles sont séparées, ce n'est pas une panne : note-le, et vérifie qu'une sauvegarde faite dans l'un se restaure bien dans l'autre.

## 11. Mise à jour de version

À faire quand une nouvelle version a été publiée (demande à la personne qui publie l'app de te prévenir).

L'app cherche une nouvelle version à chaque ouverture et à chaque retour au premier plan, quand il y a du réseau. Elle la télécharge en arrière-plan, puis l'applique seulement quand l'accueil (« Mes sélections ») est affiché : l'écran se recharge d'un coup, une seconde. Jamais pendant une séance, dans l'éditeur, les réglages ou la sauvegarde : là, la nouvelle version attend le retour à l'accueil (ou le lancement suivant).

- [ ] Avant la publication, note la ligne « Version de l'app : … » dans « À propos ».
- [ ] Après la publication, avec du réseau, ouvre l'app et reste sur l'accueil (ou passe sur une autre app puis reviens).
  - On doit voir : au bout de quelques secondes, l'accueil se recharge tout seul. Dans « À propos », un identifiant de version différent. Toutes les données sont intactes (sélections, compteurs, date de dernière sauvegarde).
- [ ] Si rien ne change après une minute, ferme complètement l'app et rouvre-la (peut-être deux fois), puis regarde « À propos ».
- [ ] Si une nouvelle version arrive pendant une séance : la séance continue normalement ; la mise à jour se fait au retour à l'accueil.

## 12. Le lendemain

- [ ] Le lendemain (après 4 h du matin, heure locale), sans avoir rouvert l'app dans l'intervalle, ouvre-la.
  - On doit voir : les sélections et l'historique sont là. La ligne « Essai » affiche de nouveau 20 nouvelles cartes (« … · 20 nouv. »), et les cartes notées « À revoir » ou « Difficile » la veille sont dues (par exemple « 1 dues · 20 nouv. » si tu as suivi l'essai 5 à la lettre). Les cartes notées « Facile » ne reviennent qu'à la date annoncée sous le bouton (« 8 j »).
- [ ] Touche « Essai », choisis « Rappel ».
  - On doit voir : des nouvelles cartes (« … nouv. ») : les mots dont tous les kanji ont été vus la veille arrivent. « Commencer » est actif.
- [ ] Si, au bout de plusieurs jours sans ouvrir l'app, les données ont disparu : note le nombre de jours, l'appareil, la version d'iOS, si l'app était installée ou dans Safari, puis restaure la dernière sauvegarde.

## 13. Cocher en glissant, et l'onglet Kanji Tamago

Rien n'est enregistré pendant cet essai : on sort par « Annuler ».

- [ ] À l'accueil, touche « Nouvelle sélection », puis l'onglet « Kanji Tamago » (à côté de « Niveaux JLPT »).
  - On doit voir : « Kanji du manuel « 漢字たまご 初級 », leçon par leçon. », puis les leçons 1 à 15 avec leur thème en japonais, et un groupe « Parties de kanji » entre les leçons 6 et 7.
- [ ] Dans « Leçon 1 », touche « Tout cocher », puis l'onglet « Niveaux JLPT ».
  - On doit voir : « 9 kanji cochés » en bas de la page, dans les deux onglets. Dans N5, 私 est coché (bord bleu et coin rouge).
- [ ] Reviens sur « Kanji Tamago ». Dans « Leçon 2 », pose le doigt sur 一 et glisse vers la droite jusqu'au bout de la ligne.
  - On doit voir : chaque case traversée se coche, la page ne défile pas, et le nombre de kanji cochés augmente d'autant.
- [ ] Refais le même glissement, en partant de 一 qui est maintenant coché.
  - On doit voir : les cases traversées se décochent.
- [ ] Pose le doigt sur une case, attends une demi-seconde sans bouger, puis glisse vers le bas.
  - On doit voir : la case se coche pendant l'attente, puis celles que tu traverses, sur plusieurs lignes. La page ne défile pas ; aucune loupe, aucun texte surligné, aucun menu.
- [ ] Glisse vers le haut ou vers le bas sans attendre.
  - On doit voir : la page défile, aucune case ne change.
- [ ] Touche une case d'un petit coup, puis « Annuler » en bas de la page.
  - On doit voir : seule cette case change. À l'accueil, tes sélections sont comme avant.

## 14. Écran d'aide et bulles « ? »

- [ ] À l'accueil, touche « Aide », fais défiler jusqu'en bas, puis touche « Retour ».
  - On doit voir : l'écran « Comment ça marche », de « En trois gestes » à « Sauvegarder et restaurer ». Le texte tient dans la largeur, rien n'est coupé.
- [ ] À l'accueil, touche le « ? » à côté de « Mes sélections », puis touche le titre.
  - On doit voir : une explication se déplie sous le titre (« Une sélection est ta liste de kanji à réviser… »), puis se referme.
- [ ] Touche « Essai », puis le « ? » à côté d'« Exercice », puis « Quelle différence ? » en bas.
  - On doit voir : la liste des exercices expliqués ; la seconde bulle s'ouvre et la première se ferme. L'exercice choisi ne change pas.
- [ ] Lance « Lecture » avec « Réviser quand même », touche « Montrer », puis « Comment me noter ? ». Termine par « Arrêter ».
  - On doit voir : « Note-toi honnêtement… » sous les notes. Ouvrir la bulle ne note pas la carte.
- [ ] Dans « Réglages », touche chaque « ? » l'un après l'autre.
  - On doit voir : une seule bulle ouverte à la fois, lisible en entier. Le « ? » se touche du premier coup, sans changer le réglage voisin.

## 15. Clair et sombre

- [ ] Dans « Réglages », sous « Apparence », choisis « Sombre », puis passe par l'accueil, « Modifier » à côté de « Essai » et une carte d'« Écriture ».
  - On doit voir : tout de suite un fond presque noir et un texte clair, sur tous les écrans. Rien d'illisible ; l'encre de ton tracé est claire.
- [ ] Regarde le haut de l'écran, dans l'app installée.
  - On doit voir : l'heure et la batterie restent lisibles. Sinon, note-le avec une capture.
- [ ] Ferme complètement l'app et rouvre-la.
  - On doit voir : l'app s'ouvre en sombre, sans éclair blanc au démarrage.
- [ ] Choisis « Clair », puis mets le téléphone en mode sombre.
  - On doit voir : l'app reste claire (fond crème, texte presque noir).
- [ ] Choisis « Automatique (comme le téléphone) », puis change le mode du téléphone et reviens dans l'app.
  - On doit voir : l'app suit le téléphone, sans la relancer.
- [ ] Toujours en « Automatique (comme le téléphone) », trace un ou deux traits d'une carte d'« Écriture », change le mode du téléphone, puis reviens et finis le kanji.
  - On doit voir : les traits déjà faits sont encore là, dans une encre lisible sur le nouveau fond, et le tracé continue. Remets ensuite le réglage que tu préfères.

## 16. Police des kanji

À faire en mode avion : les polices sont fournies avec l'app.

- [ ] Dans « Réglages », sous « Police des kanji », compare les aperçus « 漢字さ » à droite de chaque choix.
  - On doit voir : six choix, « Mincho (imprimé, par défaut) », « Gothique (traits droits) », « Arrondi (gothique aux bouts ronds) », « Manuel scolaire (proche de l'écriture à la main) », « Manuscrit (écriture courante) » et « Calligraphie (au pinceau) », avec six dessins différents. Aucun carré vide.
- [ ] Fais défiler jusqu'à « Police des kanji » et touche chaque police, puis chaque « Style des kanji à tracer ».
  - On doit voir : l'aperçu (« Sur les cartes » et « À tracer ») reste en haut de l'écran, sous l'encoche, et change à chaque choix.
- [ ] Trace le kanji du doigt dans la case « À tracer ».
  - On doit voir : l'écran ne défile pas sous le doigt, les traits acceptés prennent la forme choisie, et la case se vide peu après le dernier trait.
- [ ] Choisis « Calligraphie (au pinceau) », puis regarde la liste des kanji (« Modifier » à côté de « Essai ») et une carte « Lecture ».
  - On doit voir : les kanji au pinceau dans la liste et en grand sur la carte. Dans la liste, tous les kanji ont le même style.
- [ ] Vérifie que « Style des kanji à tracer » est sur « Comme la police des kanji (par défaut) ». Trace un kanji dans « Écriture », puis change de police et retrace-le.
  - On doit voir : chaque trait accepté prend la forme de la police choisie, et le kanji fini ressemble à celui de la liste. Refais-le avec chaque police, dans les deux variantes de tracé ; en tracé libre, l'épaisseur de ton trait et le modèle changent.
- [ ] Ferme complètement l'app et rouvre-la, puis retourne dans « Réglages ».
  - On doit voir : « Calligraphie (au pinceau) » est toujours choisi. Remets ensuite la police que tu préfères.

## 17. Style des kanji à tracer

- [ ] Dans « Réglages », choisis « Correction en direct » et, sous « Style des kanji à tracer », « Stylo (trait fin) ». Lance « Écriture » avec « Réviser quand même » et trace un kanji.
  - On doit voir : ton trait est fin ; une fois accepté, il est remplacé par un trait fin d'épaisseur constante. La correction accepte et refuse les traits comme avant.
- [ ] Sur une autre carte, touche « Je ne sais pas », puis « Ordre des traits ».
  - On doit voir : le modèle au trait fin, puis ses traits redessinés un par un, dans l'ordre, sans trou ni morceau manquant.
- [ ] Choisis « Feutre (trait épais) » et trace un kanji simple, puis un kanji chargé (par exemple 語 ou 曜).
  - On doit voir : un trait épais et régulier, aux bouts ronds, un peu plus fin sur le kanji chargé. On distingue encore tous ses traits. Le trait du doigt est aussi épais que le modèle.
- [ ] Choisis « Pinceau » et refais une carte.
  - On doit voir : des traits plus épais, avec des pleins et des déliés. Remets ensuite « Comme la police des kanji (par défaut) ».

## Ce qu'on rapporte à la fin

Pour chaque case qui n'a pas donné ce qui était attendu : le numéro de l'essai, l'appareil, la version d'iOS ou d'Android, le navigateur, le geste, l'écran, et si possible une capture ou une vidéo. Pour le tracé qui ne répond plus, suivre la liste détaillée de l'essai 6.
