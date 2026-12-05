# Essais à faire sur un vrai téléphone

Cette liste sert à vérifier à la main ce qu'un ordinateur ne sait pas vérifier : installation sur l'écran d'accueil, tracé au doigt, clavier japonais, partage de fichier, conservation des données. Pas besoin d'être développeur : on suit les étapes dans l'ordre, on coche, et on note ce qui ne va pas.

Avant de commencer :

- Prévois une trentaine de minutes, et un second jour pour l'essai 12.
- Garde un papier ou un fichier de notes. Pour chaque problème, écris : l'appareil (modèle), la version d'iOS ou d'Android, ce que tu faisais (le geste), l'écran, et ce que tu as vu à la place de ce qui était attendu.
- Fais l'essai sur l'iPhone d'abord (Safari), puis sur Android (Chrome) si tu en as un. Les essais marqués « iPhone » ou « Android » ne concernent que l'un des deux.
- Adresse de l'app : `https://<compte>.github.io/kanji-app/` (remplace `<compte>` par le nom du compte GitHub qui publie l'app).

## 1. Ouvrir le lien

- [ ] Ouvre l'adresse de l'app dans Safari (iPhone) ou Chrome (Android).
  - On doit voir : un écran titré « Mes sélections », avec une ligne « Tout » et le bouton « Nouvelle sélection ». Le compteur de « Tout » affiche « 0 dues · 0 nouv. » tant qu'aucune sélection n'existe. Aucun message d'erreur.
- [ ] Touche « Réglages », puis « Retour ».
  - On doit voir : l'écran « Réglages » (nouvelles cartes par jour 20, variante de tracé, tolérance 1,3, contour gris, comparaison), puis l'accueil.
- [ ] Touche « Sauvegarde » puis « Retour », et « À propos » depuis les réglages.
  - On doit voir : l'écran « Sauvegarde » (avec « Dernière sauvegarde : jamais »), et l'écran « À propos » avec les sources et la ligne « Version de l'app : … ».
- [ ] Laisse l'app ouverte une minute avec du réseau : c'est ce qui permet de la garder pour le hors ligne.

## 2. Installer sur l'écran d'accueil

Dans « Réglages », l'encadré « Installer sur l'écran d'accueil » rappelle les étapes ci-dessous. Il disparaît une fois l'app installée.

### iPhone, Safari

- [ ] Dans Safari, touche le bouton Partager (le carré avec une flèche vers le haut).
- [ ] Fais défiler la liste, touche « Sur l'écran d'accueil », puis « Ajouter ».
  - On doit voir : une icône « Kanji » sur l'écran d'accueil.
- [ ] Ferme Safari, puis ouvre l'app par son icône.
  - On doit voir : l'app en plein écran, sans la barre d'adresse de Safari, titrée « Mes sélections ». Rien n'est caché sous l'encoche en haut ni sous la barre en bas de l'écran.
- [ ] Attention : l'app installée peut avoir un stockage séparé de celui de Safari. Si tu avais déjà créé des sélections dans Safari, elles n'apparaissent pas : c'est normal, installe d'abord et crée tes sélections ensuite (ou passe par l'essai 10).
- [ ] Dans « Réglages », vérifie que l'encadré « Installer sur l'écran d'accueil » n'est plus affiché.

### Android, Chrome

- [ ] Dans Chrome, touche le menu (les trois points en haut à droite).
- [ ] Touche « Installer l'application » (ou « Ajouter à l'écran d'accueil »), puis confirme.
  - On doit voir : une icône « Kanji » sur l'écran d'accueil.
- [ ] Ouvre l'app par son icône.
  - On doit voir : l'app en plein écran, sans barre d'adresse, titrée « Mes sélections ».

## 3. Couper le réseau et relancer

- [ ] Ferme complètement l'app (iPhone : glisse depuis le bas de l'écran et pousse l'app vers le haut ; Android : vue des applications récentes, balaie l'app).
- [ ] Active le mode avion (coupe aussi le Wi-Fi).
- [ ] Rouvre l'app par son icône.
  - On doit voir : l'app s'ouvre normalement et affiche « Mes sélections ». Aucune page blanche, aucun « Vous n'êtes pas connecté à Internet ».
- [ ] Touche « Réglages » puis « À propos ».
  - On doit voir : les écrans s'affichent. Laisse le mode avion pour les essais 4 à 8 : tout doit marcher sans réseau, y compris les tracés.

## 4. Créer une sélection

- [ ] Touche « Nouvelle sélection ».
  - On doit voir : un champ de nom et la liste des kanji par niveau (N5, N4), chacun marqué « jamais vu ». Le bouton d'enregistrement est inactif tant que rien n'est coché, avec le message « Coche au moins un kanji pour enregistrer. ».
- [ ] Touche « Enregistrer » sans nom, après avoir coché un kanji.
  - On doit voir : le message « Donne un nom à la sélection. », rien n'est enregistré.
- [ ] Donne un nom (par exemple « Essai »), coche une dizaine de kanji, puis enregistre.
  - On doit voir : retour à l'accueil, avec une ligne « Essai » et un compteur du type « 0 dues · 20 nouv. ». Une ligne « Tout » est toujours présente.
- [ ] Touche « Modifier » à côté de « Essai », décoche un kanji, enregistre.
  - On doit voir : la sélection est modifiée (le compteur « kanji cochés » correspond).

## 5. Une séance de chaque exercice

Touche la ligne « Essai » : l'écran de lancement propose « Exercice » avec les choix « Lecture », « Rappel », « Écriture », « Kanji → kana », « Kana → kanji », « Tous mélangés », puis « Commencer », « Réviser quand même » et « Retour ». Fais une courte séance (trois ou quatre cartes) pour chacun des cinq exercices, en choisissant l'exercice à chaque fois. Pendant une séance, « Arrêter » (en haut à droite) ramène à l'accueil.

### Lecture

- [ ] Choisis « Lecture », touche « Commencer ».
  - On doit voir : un kanji ou un mot japonais en grand, et le bouton « Montrer ».
- [ ] Touche « Montrer ».
  - On doit voir : le verso (sens, lectures, exemples) et quatre boutons « À revoir », « Difficile », « Correct », « Facile », chacun avec un délai (par exemple « 10 min »).
- [ ] Touche une note. On doit voir la carte suivante. À la fin : « Séance terminée » et le nombre de réponses.

### Rappel

- [ ] Choisis « Rappel », « Commencer ».
  - On doit voir : un sens en français. Après « Montrer », le mot en japonais et les quatre notes.

### Écriture au doigt, correction en direct (réglage par défaut)

- [ ] Choisis « Écriture », « Commencer ».
  - On doit voir : le sens et les lectures d'un kanji, une zone de tracé, et les boutons « Montrer le trait suivant », « Recommencer » et « Je ne sais pas ». La page ne défile pas pendant que tu traces.
- [ ] Trace le kanji trait par trait, du bon côté et dans le bon sens. Fais exprès une erreur sur un trait.
  - On doit voir : un trait juste reste dessiné ; un trait faux est refusé (et compté). Après le dernier trait : « Terminé : N erreur(s) · note proposée : … » et les quatre notes, avec la note proposée mise en avant.
- [ ] Sur une autre carte, touche « Montrer le trait suivant » (indice), puis « Recommencer ».
  - On doit voir : le trait suivant s'anime ; « Recommencer » efface le dessin et repart de zéro. À l'arrivée, « indice utilisé » apparaît dans le résumé.
- [ ] Sur une autre carte, touche « Je ne sais pas ».
  - On doit voir : « Modèle montré · note proposée : À revoir » et le modèle du kanji.

### Écriture au doigt, tracé libre puis modèle

- [ ] Va dans « Réglages » et choisis « Tracé libre puis modèle » (variante de tracé), puis « Retour ».
- [ ] Refais une séance « Écriture ».
  - On doit voir : une zone de tracé et les boutons « Annuler le trait », « Effacer » et « Valider ». Aucun trait n'est corrigé pendant que tu dessines.
- [ ] Dessine, puis touche « Annuler le trait » : le dernier trait disparaît. Touche « Effacer » : tout disparaît. Redessine, puis « Valider ».
  - On doit voir : « Compare avec le modèle, puis note-toi. », ton dessin et le modèle, des boutons « Côte à côte » et « Superposé » qui changent l'affichage, et les quatre notes.
- [ ] Remets « Correction en direct » dans les réglages si tu préfères.

### Kanji → kana, au clavier japonais

- [ ] Si le clavier japonais n'est pas installé : à la première carte, l'app affiche « Activer le clavier japonais » avec les étapes (iPhone : Réglages, Général, Clavier, Claviers, Ajouter un clavier, puis Japonais, Kana ou Romaji ; Android : Réglages, Système, Langues et saisie, Clavier à l'écran, Gboard, Langues, puis Japonais). Un bouton « Aide clavier » la rouvre. Ensuite, touche le globe du clavier pour passer au japonais. Sinon, active-le à la main et reviens.
- [ ] Choisis « Kanji → kana », « Commencer ».
  - On doit voir : « Lecture en kana ? », un kanji ou un mot, un champ de saisie avec le clavier ouvert, et un bouton « Valider » (inactif tant que le champ est vide).
- [ ] Tape la bonne lecture en hiragana avec le clavier japonais, convertis si le clavier propose des suggestions, puis touche « Valider » (ou la touche de validation du clavier).
  - On doit voir : « Juste » puis les notes « Difficile », « Correct », « Facile ».
- [ ] À une autre carte, tape une mauvaise lecture.
  - On doit voir : « Faux : tu as tapé « … » », la bonne lecture, et un bouton « Continuer » (la carte est comptée « À revoir »).
- [ ] À une autre carte, tape des lettres latines (par exemple « eiga »).
  - On doit voir : « Ce sont des lettres latines : passe au clavier japonais. », aucune faute comptée.
- [ ] À une autre carte, tape un kanji (par exemple le mot lui-même).
  - On doit voir : « Tape la lecture en hiragana. », aucune faute comptée.

### Kana → kanji

- [ ] Choisis « Kana → kanji », « Commencer ».
  - On doit voir : la lecture d'un mot en kana, avec une case vide par kanji à tracer, et la zone de tracé. Pour un mot de plusieurs kanji : « Kanji 1/2 », etc.
- [ ] Trace chaque kanji l'un après l'autre.
  - On doit voir : la case du kanji tracé se remplit, puis le résumé et les notes comme pour « Écriture ».

### Mélange

- [ ] Choisis « Tous mélangés » : on doit voir se succéder des cartes de plusieurs exercices. Termine la séance : « Séance terminée », « Réviser quand même » et « Accueil ».

## 6. Le cas « le tracé ne répond plus »

Ce problème a été vu une fois sur un prototype et n'a pas pu être reproduit (voir `docs/trace-blocage.md`). On le surveille pendant tous les essais de tracé.

- [ ] Pendant les séances « Écriture » et « Kana → kanji » de l'essai 5, fais volontairement ceci : trace un trait, change d'application puis reviens ; commence un trait et lâche le doigt hors de la zone ; tourne l'écran ; verrouille puis déverrouille le téléphone en pleine carte ; fais un geste de balayage depuis le bord de l'écran.
  - On doit voir : le tracé continue de répondre au doigt après chacun de ces gestes (au pire, « Recommencer » ou « Effacer » le remet d'aplomb).
- [ ] Si le tracé ne répond plus, note exactement :
  1. l'appareil (par exemple « iPhone 13 ») et la version d'iOS (Réglages, Général, Informations) ou d'Android ;
  2. le navigateur (Safari, Chrome) ou « app installée sur l'écran d'accueil » ;
  3. le geste qui a précédé le blocage (par exemple « changé d'appli puis revenu », « trait commencé hors de la zone ») ;
  4. l'écran : exercice (Écriture ou Kana → kanji), variante de tracé (correction en direct ou tracé libre), numéro de la carte dans la séance, et si on était au premier ou à un autre kanji du mot ;
  5. ce qui reste possible : les boutons répondent-ils ? « Recommencer » ou « Effacer » débloquent-ils ? Fermer l'app complètement débloque-t-il ?
  6. si possible, une vidéo de l'écran.

## 7. Sauvegarde vers iCloud Drive, puis restauration

- [ ] Touche « Sauvegarde », puis « Sauvegarder ».
  - On doit voir : la feuille de partage du téléphone, avec un fichier `app-kanji-AAAA-MM-JJ.json`.
- [ ] iPhone : choisis « Enregistrer dans Fichiers », puis iCloud Drive, et enregistre. Android : choisis Drive ou un dossier du téléphone.
  - On doit voir : de retour dans l'app, « Sauvegarde remise : app-kanji-….json. Range-la où tu veux, par exemple dans iCloud Drive. » et « Dernière sauvegarde : » avec la date du jour.
- [ ] Vérifie dans l'app Fichiers que le fichier est bien dans iCloud Drive.
- [ ] Refais « Sauvegarder » et ferme la feuille de partage sans rien enregistrer.
  - On doit voir : « Partage annulé : la sauvegarde n'a pas été enregistrée. » et la date de dernière sauvegarde inchangée.
- [ ] Modifie les données : crée une sélection « À supprimer », fais une carte de plus.
- [ ] Touche « Restaurer », choisis le fichier sauvegardé.
  - On doit voir : une confirmation « Restaurer remplace toutes les données de l'app… » avec le nombre de sélections et de cartes du fichier, et les boutons « Remplacer mes données » et « Annuler ».
- [ ] Touche « Remplacer mes données ».
  - On doit voir : « Sauvegarde restaurée : N sélections, N cartes. ». À l'accueil, la sélection « À supprimer » n'existe plus et « Essai » est comme avant.
- [ ] Essaie « Restaurer » avec un fichier qui n'est pas une sauvegarde (une photo, par exemple).
  - On doit voir : un message d'erreur (« Ce fichier n'est pas une sauvegarde de l'app… »), les données ne changent pas.

## 8. Mode avion : tout est encore là

- [ ] Toujours en mode avion, refais une courte séance et une sauvegarde (« Sauvegarder » vers Fichiers, sur le téléphone).
  - On doit voir : tout marche comme avec du réseau. Désactive ensuite le mode avion.

## 9. Fermer l'app complètement

- [ ] Ferme l'app (balayage dans la vue des applications récentes), attends dix secondes, rouvre-la.
  - On doit voir : les sélections et les compteurs sont comme avant la fermeture.

## 10. Safari et app installée (iPhone)

- [ ] Ouvre le lien dans Safari, puis l'app installée. Regarde si les sélections sont les mêmes.
  - On doit voir : soit les mêmes, soit des données séparées (c'est possible sur iPhone). Si elles sont séparées, ce n'est pas une panne : note-le, et vérifie qu'une sauvegarde faite dans l'un se restaure bien dans l'autre.

## 11. Mise à jour de version

À faire quand une nouvelle version a été publiée (demande à la personne qui publie l'app de te prévenir).

- [ ] Avec du réseau, ouvre l'app, laisse-la ouverte une minute, puis ferme-la complètement. Dans « À propos », note la ligne « Version de l'app : … » avant.
- [ ] Rouvre l'app (peut-être deux fois : la nouvelle version est prête au lancement suivant, jamais au milieu d'une séance), puis regarde « À propos ».
  - On doit voir : un identifiant de version différent, et toutes les données intactes (sélections, compteurs, date de dernière sauvegarde).

## 12. Le lendemain

- [ ] Le lendemain, sans avoir rouvert l'app dans l'intervalle, ouvre-la.
  - On doit voir : les sélections et l'historique sont là. Les cartes révisées la veille reviennent avec leurs délais (par exemple les cartes « 10 min » sont dues). Les nouvelles cartes sont à nouveau disponibles (changement de journée à 4 h du matin, heure locale).
- [ ] Si, au bout de plusieurs jours sans ouvrir l'app, les données ont disparu : note le nombre de jours, l'appareil, la version d'iOS, si l'app était installée ou dans Safari, puis restaure la dernière sauvegarde.

## Ce qu'on rapporte à la fin

Pour chaque case qui n'a pas donné ce qui était attendu : le numéro de l'essai, l'appareil, la version d'iOS ou d'Android, le navigateur, le geste, l'écran, et si possible une capture ou une vidéo. Pour le tracé qui ne répond plus, suivre la liste détaillée de l'essai 6.
