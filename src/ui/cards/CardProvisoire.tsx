import type { CardProps } from './cardProps';
import { RevealCard } from './RevealCard';

/**
 * Carte provisoire des exercices « écriture », « kanji → kana » et « kana → kanji » en attendant
 * leur vraie carte (tracé, saisie) : énoncé minimal, puis auto-évaluation.
 */
export function CardProvisoire(props: CardProps) {
  const { content, elementId, exercise } = props;
  const kanji = content.kanji.get(elementId);
  const word = content.words.get(elementId);
  if (exercise === 'ecriture' && kanji) {
    return (
      <RevealCard
        card={props}
        prompt="Trace ce kanji."
        front={
          <>
            <span className="front-fr">{kanji.fr.join(', ')}</span>
            <span className="front-readings" lang="ja">
              {[...kanji.on, ...kanji.kun].join('、')}
            </span>
          </>
        }
      />
    );
  }
  if (exercise === 'kana-kanji' && word) {
    return (
      <RevealCard
        card={props}
        prompt="Écris ce mot en kanji."
        front={
          <span className="front-word" lang="ja">
            {word.kana}
          </span>
        }
      />
    );
  }
  return (
    <RevealCard
      card={props}
      prompt="Lecture en kana ?"
      front={
        <span className={word ? 'front-word' : 'front-kanji'} lang="ja">
          {word ? word.written : elementId}
        </span>
      }
    />
  );
}
