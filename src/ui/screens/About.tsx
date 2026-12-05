import lock from '../../../content/sources.lock.json';

const short = (sha: string) => sha.slice(0, 7);
const strokesVersion = /@([\d.]+)/.exec(lock.strokes)?.[1] ?? '';

function Ext({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** Sources du contenu, leurs auteurs publics et leurs licences. */
export function About() {
  return (
    <main className="screen">
      <h1>À propos</h1>
      <section className="sec">
        <p>
          Le contenu de l’app (kanji, lectures, mots, niveaux, tracés) est fabriqué à partir des sources libres
          ci-dessous. Les traductions françaises ont été rédigées pour cette app à partir de ces sources.
        </p>

        <article className="licence">
          <h3>KANJIDIC (EDRDG)</h3>
          <p>
            Kanji, lectures et sens : fichier KANJIDIC du groupe EDRDG (Electronic Dictionary Research and
            Development Group), repris par <Ext href="https://github.com/davidluzgouveia/kanji-data">kanji-data</Ext>{' '}
            (dépôt davidluzgouveia/kanji-data, version {short(lock.kanji.commit)}).
          </p>
          <p>
            Licence : Creative Commons Attribution - Partage dans les mêmes conditions 4.0 (CC BY-SA 4.0). Les
            données issues de KANJIDIC sont donc redistribuées sous la même licence, avec mention de leur origine
            (EDRDG).{' '}
            <Ext href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">Texte de la licence</Ext>.
          </p>
        </article>

        <article className="licence">
          <h3>Listes JLPT de Jonathan Waller</h3>
          <p>
            Niveaux JLPT : listes non officielles de référence de Jonathan Waller (
            <Ext href="http://www.tanos.co.uk/jlpt/">tanos.co.uk</Ext>), reprises par kanji-data pour les kanji.
          </p>
          <p>Licence : Creative Commons Attribution (CC BY).</p>
        </article>

        <article className="licence">
          <h3>open-anki-jlpt-decks</h3>
          <p>
            Mots et lectures : paquets de vocabulaire JLPT du dépôt{' '}
            <Ext href="https://github.com/jamsinclair/open-anki-jlpt-decks">open-anki-jlpt-decks</Ext> (dépôt
            jamsinclair/open-anki-jlpt-decks, version {short(lock.vocabulary.commit)}), eux-mêmes issus des listes
            de Jonathan Waller (CC BY, voir ci-dessus).
          </p>
          <p>Licence du dépôt : MIT.</p>
        </article>

        <article className="licence">
          <h3>animCJK et hanzi-writer-data-jp</h3>
          <p>
            Tracés des kanji : données <Ext href="https://github.com/chanind/hanzi-writer-data">hanzi-writer-data-jp</Ext>{' '}
            (version {strokesVersion}), issues d’animCJK et du projet Make Me A Hanzi, eux-mêmes extraits de polices
            d’Arphic Technology.
          </p>
          <p>
            Licences : Arphic Public License (Arphic PL) pour les données d’origine, GNU Lesser General Public
            License (LGPL) pour les données d’animCJK.
          </p>
        </article>
      </section>
      <a className="btn" href="#reglages">
        Retour
      </a>
    </main>
  );
}
