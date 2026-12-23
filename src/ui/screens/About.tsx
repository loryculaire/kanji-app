import lock from '../../../content/sources.lock.json';

/** Remplacé au build (vite.config.ts) : identifiant de la version de l'app. */
declare const __APP_VERSION__: string;

const short = (sha: string) => sha.slice(0, 7);
const strokesVersion = /@([\d.]+)/.exec(lock.strokes)?.[1] ?? '';

function Links({ items }: { items: [label: string, href: string][] }) {
  return (
    <ul className="links">
      {items.map(([label, href]) => (
        <li key={href}>
          <a href={href} target="_blank" rel="noopener">
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Textes de licence fournis avec l'app (public/licences/, précachés : lisibles hors ligne). */
const licence = (file: string) => `${import.meta.env.BASE_URL}licences/${file}`;

/** Liens vers des fichiers de l'app : ouverts dans l'app, sans réseau. */
function LocalLinks({ items }: { items: [label: string, file: string][] }) {
  return (
    <ul className="links">
      {items.map(([label, file]) => (
        <li key={file}>
          <a href={licence(file)}>{label}</a>
        </li>
      ))}
    </ul>
  );
}

const LIBRARIES: [name: string, version: string, licence: string, notice: string][] = [
  ['React (react, react-dom, scheduler)', '19.3.1', 'MIT', 'Copyright (c) Meta Platforms, Inc. and affiliates.'],
  ['Dexie.js', '4.4.7', 'Apache-2.0', 'Copyright (c) 2014-2017 David Fahlander'],
  ['ts-fsrs', '5.4.2', 'MIT', 'Copyright (c) 2026 Open Spaced Repetition'],
  ['Hanzi Writer', '3.7.3', 'MIT', 'Copyright (c) 2014 David Chanin'],
  ['Workbox (workbox-window, -core, -precaching, -routing, -strategies)', '7.4.1', 'MIT', 'Copyright 2018 Google LLC'],
  ['Vite (module de préchargement)', '8.4.1', 'MIT', 'Copyright (c) 2019-present, VoidZero Inc. and Vite contributors'],
];

/** Sources du contenu, leurs auteurs publics et leurs licences. Même texte dans NOTICE.md à la racine du dépôt. */
export function About() {
  return (
    <main className="screen">
      <h1>À propos</h1>
      <section className="sec">
        <p>
          Le contenu de l’app (kanji, lectures, mots, niveaux, tracés) est fabriqué à partir des sources libres
          ci-dessous. Les liens vers des sites s’ouvrent hors de l’app et ne sont jamais chargés automatiquement ;
          les textes de licence fournis avec l’app s’ouvrent dans l’app, même sans réseau.
        </p>

        <article className="licence">
          <h3>KANJIDIC2 (EDRDG)</h3>
          <p>
            Kanji, lectures et sens : fichier KANJIDIC2 du groupe EDRDG (Electronic Dictionary Research and
            Development Group), repris par kanji-data (version {short(lock.kanji.commit)}). Licence : Creative
            Commons Attribution - Partage dans les mêmes conditions 4.0 (CC BY-SA 4.0).
          </p>
          <p>
            Le contenu de l’app qui en est dérivé, traductions françaises comprises, est partagé sous la même
            licence, CC BY-SA 4.0. Les données ont été modifiées : filtrées (niveaux JLPT chargés), complétées et
            traduites en français.
          </p>
          <Links
            items={[
              ['Licence de l’EDRDG', 'https://www.edrdg.org/edrdg/licence.html'],
              ['Texte de la licence CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr'],
            ]}
          />
        </article>

        <article className="licence">
          <h3>kanji-data</h3>
          <p>
            Version {short(lock.kanji.commit)} du dépôt davidluzgouveia/kanji-data. Licence : MIT, Copyright (c)
            2019 David Gouveia.
          </p>
          <Links
            items={[
              ['Dépôt kanji-data', 'https://github.com/davidluzgouveia/kanji-data'],
              ['Fichier LICENSE', `https://github.com/davidluzgouveia/kanji-data/blob/${lock.kanji.commit}/LICENSE`],
            ]}
          />
        </article>

        <article className="licence">
          <h3>Listes JLPT de Jonathan Waller</h3>
          <p>
            Niveaux JLPT : listes non officielles de référence de Jonathan Waller (tanos.co.uk), reprises par
            kanji-data et open-anki-jlpt-decks. Licence : Creative Commons Attribution (CC BY).
          </p>
          <Links items={[['Page source des listes (tanos.co.uk)', 'http://www.tanos.co.uk/jlpt/']]} />
        </article>

        <article className="licence">
          <h3>open-anki-jlpt-decks</h3>
          <p>
            Mots et lectures : paquets de vocabulaire du dépôt jamsinclair/open-anki-jlpt-decks (version{' '}
            {short(lock.vocabulary.commit)}), eux-mêmes issus des listes de Jonathan Waller. Licence : MIT,
            Copyright (c) 2020 Jamie Sinclair.
          </p>
          <Links
            items={[
              ['Dépôt open-anki-jlpt-decks', 'https://github.com/jamsinclair/open-anki-jlpt-decks'],
              [
                'Fichier LICENSE',
                `https://github.com/jamsinclair/open-anki-jlpt-decks/blob/${lock.vocabulary.commit}/LICENSE`,
              ],
            ]}
          />
        </article>

        <article className="licence">
          <h3>animCJK et hanzi-writer-data-jp</h3>
          <p>
            Tracés des kanji : données hanzi-writer-data-jp (version {strokesVersion}), dérivées d’animCJK
            (Copyright 2016-2019 Francois Mizessyn) et du projet Make Me A Hanzi, eux-mêmes extraits des polices
            Arphic PL KaitiM GB et Arphic PL UKai (Copyright 1999 Arphic Technology Co., Ltd.). Licences : Arphic
            Public License (données issues des polices) et GNU Lesser General Public License version 3 ou
            ultérieure (données d’animCJK).
          </p>
          <p>
            Les données ont été modifiées : pour chaque kanji chargé, seuls les tracés et leurs lignes médianes
            sont gardés, regroupés par niveau JLPT.
          </p>
          <LocalLinks
            items={[
              ['Texte de l’Arphic Public License', 'ARPHICPL.TXT'],
              ['Texte de la LGPL', 'LGPL.txt'],
              ['Notice d’animCJK', 'COPYING.txt'],
            ]}
          />
          <Links
            items={[
              ['animCJK (dépôt)', 'https://github.com/parsimonhi/animCJK'],
              ['hanzi-writer-data-jp (dépôt)', 'https://github.com/chanind/hanzi-writer-data-jp'],
            ]}
          />
        </article>

        <article className="licence">
          <h2>Polices des kanji</h2>
          <p>
            Polices proposées dans les réglages (« Police des kanji »), sous SIL Open Font License 1.1 : Klee One
            (Copyright 2020 The Klee Project Authors), Shippori Mincho (Copyright 2021 The Shippori Mincho Project
            Authors), Zen Kurenaido (Copyright 2021 The Zen Kurenaido Project Authors), Zen Maru Gothic (Copyright 2021
            The Zen Maru Gothic Project Authors) et Yuji Syuku (Copyright 2021 The Yuji Project Authors).
          </p>
          <p>Les fichiers ont été modifiés : chaque police est réduite aux caractères utilisés par l’app.</p>
          <LocalLinks items={[['Texte de la SIL Open Font License', 'OFL.txt']]} />
          <Links
            items={[
              ['Klee (dépôt)', 'https://github.com/fontworks-fonts/Klee'],
              ['Shippori Mincho (dépôt)', 'https://github.com/fontdasu/ShipporiMincho'],
              ['Zen Kurenaido (dépôt)', 'https://github.com/googlefonts/zen-kurenaido'],
              ['Zen Maru Gothic (dépôt)', 'https://github.com/googlefonts/zen-marugothic'],
              ['Yuji (dépôt)', 'https://github.com/Kinutafontfactory/Yuji'],
            ]}
          />
        </article>

        <article className="licence" data-testid="bibliotheques">
          <h3>Bibliothèques incluses dans l’app</h3>
          <ul className="libs">
            {LIBRARIES.map(([name, version, lic, notice]) => (
              <li key={name}>
                {name} {version} : licence {lic}. {notice}
              </li>
            ))}
          </ul>
          <LocalLinks items={[['Textes des licences des bibliothèques', 'bibliotheques.txt']]} />
        </article>

        <p className="note">
          Les traductions françaises ont été rédigées pour cette app à partir de ces sources. Voir aussi le fichier
          NOTICE.md du dépôt.
        </p>
        <p className="note" data-testid="version-app">
          Version de l’app : {__APP_VERSION__}
        </p>
      </section>
      <a className="btn" href="#reglages">
        Retour
      </a>
    </main>
  );
}
