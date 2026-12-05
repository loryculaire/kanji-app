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

/** Sources du contenu, leurs auteurs publics et leurs licences. Même texte dans NOTICE.md à la racine du dépôt. */
export function About() {
  return (
    <main className="screen">
      <h1>À propos</h1>
      <section className="sec">
        <p>
          Le contenu de l’app (kanji, lectures, mots, niveaux, tracés) est fabriqué à partir des sources libres
          ci-dessous. Les liens s’ouvrent hors de l’app et ne sont jamais chargés automatiquement.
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
            Tracés des kanji : données hanzi-writer-data-jp (version {strokesVersion}), dérivées d’animCJK et du
            projet Make Me A Hanzi, eux-mêmes extraits de polices d’Arphic Technology. Licences : Arphic Public
            License (données d’origine) et GNU Lesser General Public License version 3 ou ultérieure (données
            d’animCJK).
          </p>
          <Links
            items={[
              ['animCJK (dépôt)', 'https://github.com/parsimonhi/animCJK'],
              ['hanzi-writer-data-jp (dépôt)', 'https://github.com/chanind/hanzi-writer-data-jp'],
              [
                'Texte de l’Arphic Public License',
                'https://raw.githubusercontent.com/chanind/hanzi-writer-data-jp/master/licenses/ARPHICPL.TXT',
              ],
              [
                'Texte de la LGPL',
                'https://raw.githubusercontent.com/chanind/hanzi-writer-data-jp/master/licenses/LGPL.txt',
              ],
            ]}
          />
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
