// Seul fichier qui importe hanzi-writer (version épinglée exactement dans package.json).
// Il concentre aussi la robustesse aux gestes interrompus : voir docs/trace-blocage.md.
import HanziWriter, { type QuizOptions } from 'hanzi-writer';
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
  /** Change la tolérance sans recréer l'instance ni perdre la progression. */
  setLeniency: (leniency: number) => void;
  /** Montre ou masque le contour gris sans recréer l'instance. */
  setShowOutline: (show: boolean) => void;
  destroy: () => void;
}

// Internes de hanzi-writer 3.7.3 utilisés ici, et seulement ici.
interface QuizInternals {
  _userStroke?: { points: unknown[] };
  _options?: { leniency?: number };
  endUserStroke: () => void;
}
interface WriterInternals {
  _quiz?: QuizInternals;
  _renderState?: { cancelAll: () => void };
}
const internals = (w: HanziWriter) => w as unknown as WriterInternals;

type DocListener = [type: string, listener: EventListenerOrEventListenerObject];

/**
 * Crée un writer dans un nœud qui n'appartient qu'à lui, à l'intérieur de `host`.
 * hanzi-writer ajoute dans son constructeur (synchrone) des écouteurs `mouseup`/`touchend` sur
 * `document` qu'il ne retire jamais : on les relève au passage pour pouvoir les retirer à la destruction.
 */
function mountWriter(host: HTMLElement, char: string, options: ConstructorParameters<typeof HanziWriter>[1]) {
  const root = document.createElement('div');
  root.style.cssText = 'position:absolute;inset:0';
  host.appendChild(root);
  const listeners: DocListener[] = [];
  const original = document.addEventListener;
  document.addEventListener = function (this: Document, type: string, listener: EventListenerOrEventListenerObject | null, opts?: boolean | AddEventListenerOptions) {
    if (listener) listeners.push([type, listener]);
    return original.call(this, type, listener as EventListenerOrEventListenerObject, opts);
  } as typeof document.addEventListener;
  let writer: HanziWriter;
  try {
    writer = new HanziWriter(root, options);
  } finally {
    document.addEventListener = original;
  }
  void writer.setCharacter(char);
  let released = false;
  /** Arrête quiz et animations de CE writer, retire ses écouteurs globaux et son nœud ; jamais rien d'autre. */
  const release = () => {
    writer.cancelQuiz();
    internals(writer)._renderState?.cancelAll();
    if (released) return;
    released = true;
    for (const [type, listener] of listeners) document.removeEventListener(type, listener);
    listeners.length = 0;
    root.remove();
  };
  return { writer, root, release };
}

/** Correction en direct dans `el`. L'instance est neuve à chaque appel ; `destroy` la libère entièrement. */
export function createLiveQuiz(el: HTMLElement, o: LiveQuizOptions): LiveQuiz {
  let destroyed = false;
  let current = 0;
  const { writer, root, release } = mountWriter(el, o.char, {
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

  root.addEventListener('touchstart', onTouchStartCapture, { capture: true });
  window.addEventListener('touchcancel', abortStroke, { capture: true });
  window.addEventListener('pointercancel', abortStroke, { capture: true });
  window.addEventListener('blur', abortStroke);
  window.addEventListener('pagehide', abortStroke);
  document.addEventListener('visibilitychange', onVisibility);

  // hanzi-writer ne lit ces options qu'au démarrage du quiz (asynchrone) : on peut encore les modifier d'ici là.
  const quizOptions: Partial<QuizOptions> = {
    leniency: o.leniency,
    onCorrectStroke: (d) => {
      current = d.strokeNum + 1;
      o.onCorrect({ nextIndex: current, totalMistakes: d.totalMistakes });
    },
    onMistake: (d) =>
      o.onMistake({ strokeIndex: d.strokeNum, totalMistakes: d.totalMistakes, mistakesOnStroke: d.mistakesOnStroke }),
    onComplete: (d) => o.onComplete({ totalMistakes: d.totalMistakes }),
  };
  void writer.quiz(quizOptions).then(() => {
    // Détruit avant le démarrage du quiz : on n'arrête que CE writer (l'hôte peut déjà servir à un autre).
    if (destroyed) release();
  });

  return {
    abortStroke,
    showNextStroke: () => {
      if (!destroyed && current < o.data.strokes.length) void writer.highlightStroke(current);
    },
    setLeniency: (leniency) => {
      quizOptions.leniency = leniency;
      const quizOpts = internals(writer)._quiz?._options;
      if (quizOpts) quizOpts.leniency = leniency;
    },
    setShowOutline: (show) => {
      if (destroyed) return;
      void (show ? writer.showOutline() : writer.hideOutline());
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      root.removeEventListener('touchstart', onTouchStartCapture, { capture: true });
      window.removeEventListener('touchcancel', abortStroke, { capture: true });
      window.removeEventListener('pointercancel', abortStroke, { capture: true });
      window.removeEventListener('blur', abortStroke);
      window.removeEventListener('pagehide', abortStroke);
      document.removeEventListener('visibilitychange', onVisibility);
      release();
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
  const { writer, release } = mountWriter(el, char, {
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
      release();
    },
  };
}
