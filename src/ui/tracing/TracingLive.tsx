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

  // Valeurs lues à la création de l'instance ; leurs changements ultérieurs sont appliqués sans la recréer.
  const dataRef = useRef(data);
  const settings = useRef({ leniency, showOutline });
  // Les effets de layout passent avant l'effet de création ci-dessous : il lit donc les valeurs à jour.
  useLayoutEffect(() => {
    dataRef.current = data;
    settings.current = { leniency, showOutline };
  });

  // Une instance hanzi-writer neuve par kanji et par « Recommencer » ; détruite au démontage.
  // Volontairement indépendant de l'identité de `data` : un parent qui recalcule l'objet ne remet rien à zéro.
  useEffect(() => {
    const host = hostRef.current!;
    const size = host.clientWidth;
    let timer: ReturnType<typeof setTimeout> | undefined;
    hintUsedRef.current = false;
    setProgress(START);
    setPadding(paddingFor(size));
    const quiz = createLiveQuiz(host, {
      char,
      data: dataRef.current,
      size,
      leniency: settings.current.leniency,
      showOutline: settings.current.showOutline,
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
  }, [char, attempt]);

  useEffect(() => {
    quizRef.current?.setLeniency(leniency);
  }, [leniency]);

  useEffect(() => {
    quizRef.current?.setShowOutline(showOutline);
  }, [showOutline]);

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
