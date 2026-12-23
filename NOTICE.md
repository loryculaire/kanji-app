# Attributions et licences des données

Le contenu de l'app (kanji, lectures, mots, niveaux JLPT, tracés) est fabriqué à partir des sources libres ci-dessous, aux versions figées dans `content/sources.lock.json`. L'écran « À propos » de l'app reprend ce texte.

## KANJIDIC2 (EDRDG)

Kanji, lectures et sens : fichier KANJIDIC2 du groupe EDRDG (Electronic Dictionary Research and Development Group), repris par kanji-data. Licence : Creative Commons Attribution - Partage dans les mêmes conditions 4.0 (CC BY-SA 4.0).

Le contenu de l'app qui en est dérivé, traductions françaises comprises (`content/fr/`), est partagé sous la même licence, CC BY-SA 4.0. Les données ont été modifiées : filtrées (niveaux JLPT chargés), complétées et traduites en français.

- Licence de l'EDRDG : https://www.edrdg.org/edrdg/licence.html
- CC BY-SA 4.0 : https://creativecommons.org/licenses/by-sa/4.0/deed.fr

## kanji-data

Dépôt https://github.com/davidluzgouveia/kanji-data, commit `00fd7079c3890f430759536f91aa5e854ec0ca4f`. Licence MIT, Copyright (c) 2019 David Gouveia (fichier LICENSE du dépôt à ce commit).

## Listes JLPT de Jonathan Waller

Niveaux JLPT : listes non officielles de référence de Jonathan Waller, reprises par kanji-data et open-anki-jlpt-decks. Licence : Creative Commons Attribution (CC BY). Source : http://www.tanos.co.uk/jlpt/

## open-anki-jlpt-decks

Dépôt https://github.com/jamsinclair/open-anki-jlpt-decks, commit `1ad66734417aca9dbcca6b2d5ee440cb13ab3ba0`. Vocabulaire issu des listes de Jonathan Waller. Licence MIT, Copyright (c) 2020 Jamie Sinclair (fichier LICENSE du dépôt à ce commit).

## animCJK et hanzi-writer-data-jp

Tracés des kanji : paquet npm `hanzi-writer-data-jp` 0.0.1, dérivé d'animCJK (https://github.com/parsimonhi/animCJK, Copyright 2016-2019 Francois Mizessyn) et de Make Me A Hanzi (https://github.com/skishore/makemeahanzi), eux-mêmes extraits des polices Arphic PL KaitiM GB et Arphic PL UKai (Copyright (C) 1999 Arphic Technology Co., Ltd.). Dépôt du paquet : https://github.com/chanind/hanzi-writer-data-jp

Licences : Arphic Public License (données issues des polices) et GNU Lesser General Public License, version 3 ou ultérieure (données d'animCJK). Les textes fournis avec le paquet sont recopiés tels quels dans ce dépôt (dossier `licenses/`) et dans l'app (dossier `licences/`, lisible hors ligne depuis « À propos ») :

- [Arphic Public License](licenses/ARPHICPL.TXT)
- [GNU Lesser General Public License (avec la notice Unicode qui le précède dans le paquet)](licenses/LGPL.txt)
- [Notice d'origine d'animCJK](licenses/COPYING.txt)

Les données ont été modifiées : pour chaque kanji chargé, seuls les tracés (`strokes`) et les lignes médianes (`medians`) sont gardés, regroupés par niveau JLPT dans `src/content/data/strokes-N.json` ; les autres champs du paquet sont retirés.

## Polices des kanji

Polices proposées dans les réglages (« Police des kanji »), sous SIL Open Font License, Version 1.1 ([texte](licenses/OFL.txt), même fichier dans l'app : `licences/OFL.txt`) :

- Klee One — Copyright 2020 The Klee Project Authors (https://github.com/fontworks-fonts/Klee)
- Shippori Mincho — Copyright 2021 The Shippori Mincho Project Authors (https://github.com/fontdasu/ShipporiMincho)
- Zen Kurenaido — Copyright 2021 The Zen Kurenaido Project Authors (https://github.com/googlefonts/zen-kurenaido)
- Zen Maru Gothic — Copyright 2021 The Zen Maru Gothic Project Authors (https://github.com/googlefonts/zen-marugothic)
- Yuji Syuku — Copyright 2021 The Yuji Project Authors (https://github.com/Kinutafontfactory/Yuji)

Les fichiers ont été modifiés : chaque police est réduite aux caractères utilisés par l'app (`tools/fonts/subset.py`, résultat dans `src/assets/fonts/`).

## Bibliothèques incluses dans l'app

L'app construite contient du code des bibliothèques suivantes (versions de `package-lock.json`). Leurs mentions de licence ne survivent pas à la minification : le texte de chaque licence, recopié tel quel depuis le paquet npm, est dans [licenses/bibliotheques.txt](licenses/bibliotheques.txt) (même fichier dans l'app : `licences/bibliotheques.txt`).

| Bibliothèque | Version | Licence | Mention |
|---|---|---|---|
| React (`react`, `react-dom`, `scheduler`) | 19.3.1 (scheduler 0.28.0) | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| Dexie.js | 4.4.7 | Apache-2.0 | Copyright (c) 2014-2017 David Fahlander |
| ts-fsrs | 5.4.2 | MIT | Copyright (c) 2026 Open Spaced Repetition |
| Hanzi Writer | 3.7.3 | MIT | Copyright (c) 2014 David Chanin |
| Workbox (`workbox-window`, `workbox-core`, `workbox-precaching`, `workbox-routing`, `workbox-strategies`) | 7.4.1 | MIT | Copyright 2018 Google LLC |
| Vite (module de préchargement inséré au build) | 8.4.1 | MIT | Copyright (c) 2019-present, VoidZero Inc. and Vite contributors |

`npm run licences:build` régénère `licenses/bibliotheques.txt` et sa copie après une montée de version ; un test échoue tant qu'ils ne sont pas à jour.
