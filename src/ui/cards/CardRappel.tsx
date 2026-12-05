import type { CardProps } from './cardProps';
import { RevealCard } from './RevealCard';

/** Rappel (mots) : on voit le sens français, on donne de tête le mot en japonais. */
export function CardRappel(props: CardProps) {
  const word = props.content.words.get(props.elementId);
  return <RevealCard card={props} front={<span className="front-fr">{word?.fr.join(', ')}</span>} />;
}
