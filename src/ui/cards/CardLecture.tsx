import type { CardProps } from './cardProps';
import { RevealCard } from './RevealCard';

/** Lecture : on voit l'élément en japonais, on donne de tête sens et lecture. */
export function CardLecture(props: CardProps) {
  const word = props.content.words.get(props.elementId);
  const text = word ? word.written : props.elementId;
  return (
    <RevealCard
      card={props}
      front={
        <span className={word ? 'front-word' : 'front-kanji'} lang="ja">
          {text}
        </span>
      }
    />
  );
}
