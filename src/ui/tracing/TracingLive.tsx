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
  /** Indice utilisé et erreurs déjà commises sur ce kanji : « Recommencer » efface le dessin, pas ces comptes. */
  const hintUsedRef = useRef(false);
  const carriedRef = useRef(0);
  const totalRef = useRef(0);
  const [progress, setProgress] = useState<Progress>(START);
  const [attempt, setAttempt] = useState(0);
  const [geometry, setGeometry] = useState({ padding: 0, size: 0 });
  const total = data.strokes.length;

  // Données lues à la création de l'instance : un parent qui recalcule l'objet ne remet rien à zéro.
  const dataRef = useRef(data);
  useLayoutEffect(() => {
    dataRef.current = data;
  });

  // Une instance hanzi-writer neuve par kanji et par « Recommencer » ; détruite au démontage.
  // Tolérance et contour sont figés pour la carte. La zone peut ensuite changer de taille (rotation) :
  // le dessin suit sans recréer l'instance (voir hanziAdapter).
  useEffect(() => {
    const host = hostRef.current!;
    const size = host.clientWidth;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const carried = carriedRef.current;
    totalRef.current = carried;
    setProgress({ ...START, mistakes: carried, hintUsed: hintUsedRef.current });
    setGeometry({ padding: paddingFor(size), size });
    const quiz = createLiveQuiz(host, {
      char,
      data: dataRef.current,
      size,
      leniency,
      showOutline,
      onCorrect: ({ nextIndex }) => setProgress((p) => ({ ...p, index: nextIndex })),
      onMistake: ({ strokeIndex, totalMistakes, mistakesOnStroke }) => {
        totalRef.current = carried + totalMistakes;
        setProgress((p) => ({
          ...p,
          mistakes: carried + totalMistakes,
          hintFor: mistakesOnStroke >= 3 ? strokeIndex : p.hintFor,
        }));
      },
      onComplete: ({ totalMistakes }) => {
        const mistakes = carried + totalMistakes;
        setProgress((p) => ({ ...p, mistakes, done: true }));
        const hintUsed = hintUsedRef.current;
        timer = setTimeout(() => onDoneRef.current({ mistakes, hintUsed }), DONE_DELAY_MS);
      },
    });
    quizRef.current = quiz;
    return () => {
      clearTimeout(timer);
      quiz.destroy();
      quizRef.current = null;
    };
  }, [char, attempt, leniency, showOutline]);

  const abortOpenStroke = () => quizRef.current?.abortStroke();

  const restart = () => {
    carriedRef.current = totalRef.current;
    setAttempt((a) => a + 1);
  };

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
      <div className="tracing-fit">
        <div className="tracing-zone" data-testid="zone-trace" data-padding={geometry.padding} data-size={geometry.size}>
          <div ref={hostRef} className="tracing-host" />
        </div>
      </div>
      <p className="tracing-status" data-testid="etat-trace" aria-live="polite">
        {status}
      </p>
      <p className="tracing-hint">
        {progress.hintFor === progress.index && !progress.done ? `Indice : trait ${progress.hintFor + 1} montré` : ''}
      </p>
      <div className="tracing-row">
        {/* Un trait resté ouvert est abandonné avant le clic : il ne compte pas comme une erreur. */}
        <button type="button" onPointerDown={abortOpenStroke} onClick={showHint} disabled={progress.done}>
          Montrer le trait suivant
        </button>
        <button type="button" onPointerDown={abortOpenStroke} onClick={restart}>
          Recommencer
        </button>
      </div>
    </div>
  );
}
