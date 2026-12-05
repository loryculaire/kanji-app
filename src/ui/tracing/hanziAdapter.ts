// Seul fichier qui importe hanzi-writer (version épinglée exactement dans package.json).
// Il concentre aussi la robustesse aux gestes interrompus : voir docs/trace-blocage.md.
import HanziWriter from 'hanzi-writer';
import type { StrokeData } from '../../domain/types';

/** Marge interne du modèle, proportionnelle à la taille de la zone (14 px pour 340 px, comme le prototype). */
export function paddingFor(size: number): number {
  return Math.round((size * 14) / 340);
}

const INK = '#1d2330';

export interface LiveQuizOptions {
  char: string;
  data: StrokeData;
  size: number;
  leniency: number;
  showOutline: boolean;
  onCorrect: (r: { nextIndex: number; totalMistakes: number }) => void;
  onMistake: (r: { strokeIndex: number; totalMistakes: number; mistakesOnStroke: number }) => void;
  onComplete: (r: { totalMistakes: number }) => void;
}

export interface LiveQuiz {
  /** Abandonne le trait en cours, sans le noter. */
  abortStroke: () => void;
  /** Surligne le trait attendu (bouton « Montrer le trait suivant »). */
  showNextStroke: () => void;
  destroy: () => void;
}

// Internes de hanzi-writer 3.7.3 utilisés ici, et seulement ici.
interface QuizInternals {
  _userStroke?: { points: unknown[] };
  endUserStroke: () => void;
}
interface WriterInternals {
  _quiz?: QuizInternals;
  _renderState?: { cancelAll: () => void };
}
const internals = (w: HanziWriter) => w as unknown as WriterInternals;

function stopWriter(writer: HanziWriter, el: HTMLElement) {
  writer.cancelQuiz();
  internals(writer)._renderState?.cancelAll();
  el.replaceChildren();
}

/** Correction en direct dans `el`. L'instance est neuve à chaque appel ; `destroy` la libère entièrement. */
export function createLiveQuiz(el: HTMLElement, o: LiveQuizOptions): LiveQuiz {
  let destroyed = false;
  let current = 0;
  const writer = HanziWriter.create(el, o.char, {
    width: o.size,
    height: o.size,
    padding: paddingFor(o.size),
    charDataLoader: () => o.data,
    showCharacter: false,
    showOutline: o.showOutline,
    strokeColor: INK,
    outlineColor: '#dfe3ea',
    drawingColor: INK,
    drawingWidth: Math.round((o.size * 22) / 340),
    highlightColor: '#b3392f',
    showHintAfterMisses: 3,
    highlightOnComplete: true,
  });

  // Un trait est « en cours » côté hanzi-writer tant qu'il n'a pas reçu de touchend/mouseup.
  // hanzi-writer n'écoute ni touchcancel ni pointercancel : un geste interrompu par le système
  // laisse ce trait ouvert, et le toucher suivant ne sert alors qu'à le fermer.
  const abortStroke = () => {
    const quiz = internals(writer)._quiz;
    const stroke = quiz?._userStroke;
    if (!quiz || !stroke) return;
    // Ramené à un seul point, le trait est effacé sans être noté (chemin prévu par hanzi-writer).
    stroke.points = stroke.points.slice(0, 1);
    quiz.endUserStroke();
  };
  // Filet de sécurité : un nouveau doigt seul sur l'écran ne peut pas prolonger un trait ouvert.
  const onTouchStartCapture = (e: TouchEvent) => {
    if (e.touches.length === 1) abortStroke();
  };
  const onVisibility = () => abortStroke();

  el.addEventListener('touchstart', onTouchStartCapture, { capture: true });
  window.addEventListener('touchcancel', abortStroke, { capture: true });
  window.addEventListener('pointercancel', abortStroke, { capture: true });
  window.addEventListener('blur', abortStroke);
  window.addEventListener('pagehide', abortStroke);
  document.addEventListener('visibilitychange', onVisibility);

  void writer
    .quiz({
      leniency: o.leniency,
      onCorrectStroke: (d) => {
        current = d.strokeNum + 1;
        o.onCorrect({ nextIndex: current, totalMistakes: d.totalMistakes });
      },
      onMistake: (d) =>
        o.onMistake({ strokeIndex: d.strokeNum, totalMistakes: d.totalMistakes, mistakesOnStroke: d.mistakesOnStroke }),
      onComplete: (d) => o.onComplete({ totalMistakes: d.totalMistakes }),
    })
    .then(() => {
      // Détruit avant la fin du chargement : ne laisse pas de quiz actif derrière soi.
      if (destroyed) stopWriter(writer, el);
    });

  return {
    abortStroke,
    showNextStroke: () => {
      if (!destroyed && current < o.data.strokes.length) void writer.highlightStroke(current);
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      el.removeEventListener('touchstart', onTouchStartCapture, { capture: true });
      window.removeEventListener('touchcancel', abortStroke, { capture: true });
      window.removeEventListener('pointercancel', abortStroke, { capture: true });
      window.removeEventListener('blur', abortStroke);
      window.removeEventListener('pagehide', abortStroke);
      document.removeEventListener('visibilitychange', onVisibility);
      stopWriter(writer, el);
    },
  };
}

export interface ModelView {
  animate: () => Promise<void>;
  destroy: () => void;
}

/** Affichage du modèle (comparaison), avec animation de l'ordre des traits. */
export function createModelView(
  el: HTMLElement,
  char: string,
  data: StrokeData,
  o: { size: number; color: string },
): ModelView {
  let destroyed = false;
  const writer = HanziWriter.create(el, char, {
    width: o.size,
    height: o.size,
    padding: paddingFor(o.size),
    charDataLoader: () => data,
    showCharacter: true,
    showOutline: false,
    strokeColor: o.color,
    strokeAnimationSpeed: 1.3,
    delayBetweenStrokes: 120,
  });
  return {
    animate: async () => {
      if (!destroyed) await writer.animateCharacter();
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      stopWriter(writer, el);
    },
  };
}
