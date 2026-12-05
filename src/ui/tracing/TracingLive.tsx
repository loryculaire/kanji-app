import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { StrokeData } from '../../domain/types';
import { createLiveQuiz, paddingFor, type LiveQuiz } from './hanziAdapter';
import './tracing.css';

/** Délai entre la fin du kanji et `onDone`, le temps de voir le kanji se surligner. */
const DONE_DELAY_MS = 800;

interface Props {
  char: string;
  data: StrokeData;
  leniency: number;
  showOutline: boolean;
  onDone: (r: { mistakes: number; hintUsed: boolean }) => void;
}

interface Progress {
  index: number;
  mistakes: number;
  hintFor: number | null;
  hintUsed: boolean;
  done: boolean;
}

const START: Progress = { index: 0, mistakes: 0, hintFor: null, hintUsed: false, done: false };

const errors = (n: number) => `${n} erreur${n > 1 ? 's' : ''}`;

export function TracingLive({ char, data, leniency, showOutline, onDone }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const quizRef = useRef<LiveQuiz | null>(null);
  const onDoneRef = useRef(onDone);
  useLayoutEffect(() => {
    onDoneRef.current = onDone;
  });
  const hintUsedRef = useRef(false);
  const [progress, setProgress] = useState<Progress>(START);
  const [attempt, setAttempt] = useState(0);
  const [padding, setPadding] = useState(0);
  const total = data.strokes.length;

  // Une instance hanzi-writer neuve par kanji, par réglage et par « Recommencer » ; détruite au démontage.
  useEffect(() => {
    const host = hostRef.current!;
    const size = host.clientWidth;
    let timer: ReturnType<typeof setTimeout> | undefined;
    hintUsedRef.current = false;
    setProgress(START);
    setPadding(paddingFor(size));
    const quiz = createLiveQuiz(host, {
      char,
      data,
      size,
      leniency,
      showOutline,
      onCorrect: ({ nextIndex }) => setProgress((p) => ({ ...p, index: nextIndex })),
      onMistake: ({ strokeIndex, totalMistakes, mistakesOnStroke }) =>
        setProgress((p) => ({ ...p, mistakes: totalMistakes, hintFor: mistakesOnStroke >= 3 ? strokeIndex : p.hintFor })),
      onComplete: ({ totalMistakes }) => {
        setProgress((p) => ({ ...p, mistakes: totalMistakes, done: true }));
        const hintUsed = hintUsedRef.current;
        timer = setTimeout(() => onDoneRef.current({ mistakes: totalMistakes, hintUsed }), DONE_DELAY_MS);
      },
    });
    quizRef.current = quiz;
    return () => {
      clearTimeout(timer);
      quiz.destroy();
      quizRef.current = null;
    };
  }, [char, data, leniency, showOutline, attempt]);

  const showHint = () => {
    if (progress.done) return;
    hintUsedRef.current = true;
    setProgress((p) => ({ ...p, hintUsed: true, hintFor: p.index }));
    quizRef.current?.showNextStroke();
  };

  const status = progress.done
    ? `Terminé${progress.mistakes ? ` · ${errors(progress.mistakes)}` : ''}`
    : `Trait ${progress.index + 1} / ${total}${progress.mistakes ? ` · ${errors(progress.mistakes)}` : ''}`;

  return (
    <div className="tracing">
      <div className="tracing-zone" data-testid="zone-trace" data-padding={padding}>
        <div ref={hostRef} className="tracing-host" />
      </div>
      <p className="tracing-status" data-testid="etat-trace" aria-live="polite">
        {status}
      </p>
      <p className="tracing-hint">
        {progress.hintFor === progress.index && !progress.done ? `Indice : trait ${progress.hintFor + 1} montré` : ''}
      </p>
      <div className="tracing-row">
        <button type="button" onClick={showHint} disabled={progress.done}>
          Montrer le trait suivant
        </button>
        <button type="button" onClick={() => setAttempt((a) => a + 1)}>
          Recommencer
        </button>
      </div>
    </div>
  );
}
