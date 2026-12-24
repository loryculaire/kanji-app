import { useEffect, useRef, useState } from 'react';
import type { StrokeData } from '../../domain/types';
import type { KanjiFont, StrokeStyle } from '../kanjiFont';
import { createLiveQuiz, paddingFor } from './hanziAdapter';
import './tracing.css';

/** Temps laissé pour regarder le kanji fini avant que la zone se vide pour un nouvel essai. */
const AGAIN_DELAY_MS = 1500;

interface Props {
  char: string;
  data: StrokeData;
  leniency: number;
  /** Choix en cours, déjà enregistrés : l'aperçu est redessiné quand l'un d'eux change. */
  kanjiFont: KanjiFont;
  strokeStyle: StrokeStyle;
}

/** Aperçu des réglages : le kanji comme sur une carte, et le même à tracer du doigt, sans rien noter. */
export function FontPreview({ char, data, leniency, kanjiFont, strokeStyle }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [geometry, setGeometry] = useState({ padding: 0, size: 0 });

  useEffect(() => {
    const host = hostRef.current!;
    const size = host.clientWidth;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setGeometry({ padding: paddingFor(size), size });
    const quiz = createLiveQuiz(host, {
      char,
      data,
      size,
      leniency,
      // Toujours visible ici, quel que soit le réglage « Contour gris » : c'est lui qui montre la police.
      showOutline: true,
      outlineVar: '--muted',
      onCorrect: () => undefined,
      onMistake: () => undefined,
      onComplete: () => {
        timer = setTimeout(() => setAttempt((a) => a + 1), AGAIN_DELAY_MS);
      },
    });
    return () => {
      clearTimeout(timer);
      quiz.destroy();
    };
  }, [char, data, leniency, kanjiFont, strokeStyle, attempt]);

  return (
    <div className="font-preview" role="group" aria-label="Aperçu de la police et du tracé">
      <figure>
        <div className="preview-card" lang="ja">
          {char}
        </div>
        <figcaption>Sur les cartes</figcaption>
      </figure>
      <figure>
        <div className="tracing-zone" data-testid="zone-trace" data-padding={geometry.padding} data-size={geometry.size}>
          <div ref={hostRef} className="tracing-host" />
        </div>
        <figcaption>À tracer : essaie du doigt</figcaption>
      </figure>
    </div>
  );
}
