import { useMemo } from 'react';
import { planKanji } from '../../domain/tracePlan';
import type { CardProps } from './cardProps';
import { TraceExercise } from './TraceExercise';

/** Écriture : on voit le sens et les lectures d'un kanji, on le trace. */
export function CardEcriture(props: CardProps) {
  const { content, elementId } = props;
  const kanji = content.kanji.get(elementId);
  const plan = useMemo(() => planKanji(elementId, (c) => content.strokes.has(c)), [elementId, content]);
  if (!kanji) {
    return (
      <p className="error" role="alert">
        Carte introuvable : {elementId}
      </p>
    );
  }
  return (
    <TraceExercise
      card={props}
      plan={plan}
      prompt={
        <>
          <span className="trace-fr">{kanji.fr.join(', ')}</span>
          <span className="trace-readings" lang="ja">
            {[...kanji.on, ...kanji.kun].join('、')}
          </span>
        </>
      }
    />
  );
}
