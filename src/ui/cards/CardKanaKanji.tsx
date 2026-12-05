import { useMemo } from 'react';
import { needsMeaningHint } from '../../domain/eligibility';
import { planWord } from '../../domain/tracePlan';
import type { CardProps } from './cardProps';
import { TraceExercise } from './TraceExercise';

/**
 * Kana → kanji : on voit la lecture d'un mot, on trace ses kanji l'un après l'autre ; ses kana sont
 * donnés. Le sens s'affiche seulement si un autre mot du périmètre a la même lecture (homophone).
 */
export function CardKanaKanji(props: CardProps) {
  const { content, elementId, pool } = props;
  const word = content.words.get(elementId);
  const plan = useMemo(
    () => (word ? planWord(word.written, word.kanji, (c) => content.strokes.has(c)) : null),
    [word, content],
  );
  if (!word || !plan) {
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
      showWord
      prompt={
        <span className="trace-kana-prompt" lang="ja">
          {word.kana}
        </span>
      }
      hint={needsMeaningHint(word, pool) ? <span className="trace-fr">{word.fr.join(', ')}</span> : undefined}
    />
  );
}
