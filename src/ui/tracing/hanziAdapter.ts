// Seul fichier qui importe hanzi-writer (version épinglée exactement dans package.json).
// Il concentre aussi la robustesse aux gestes interrompus : voir docs/trace-blocage.md.
import HanziWriter, { type QuizOptions } from 'hanzi-writer';
import type { StrokeData } from '../../domain/types';
import { readStrokeStyle } from '../kanjiFont';
import { cssVar, onThemeChange } from '../theme';
import { traceModel } from './model';

/** Marge interne du modèle, proportionnelle à la taille de la zone (14 px pour 340 px, comme le prototype). */
export function paddingFor(size: number): number {
  return Math.round((size * 14) / 340);
}

const ink = () => cssVar('--ink');

/** Épaisseur du trait du doigt, que hanzi-writer lit dans le repère des tracés (1024 unités) ; le modèle peut fixer la sienne. */
function drawingWidth(size: number): number {
  return Math.round((size * (readStrokeStyle() === 'stylo' ? 14 : 22)) / 340);
}

export interface LiveQuizOptions {
  char: string;
  data: StrokeData;
  size: number;
  leniency: number;
  showOutline: boolean;
  /** Variable de couleur du contour ; un gris discret par défaut. */
  outlineVar?: string;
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
  _options: { showHintAfterMisses: number | false };
  endUserStroke: () => void;
  _handleFailure: (meta: unknown) => void;
}
interface WriterInternals {
  _options: { highlightColor: string; drawingWidth: number };
  _character?: { strokes: { points: { x: number; y: number }[] }[] };
  _quiz?: QuizInternals;
  _renderState?: { cancelAll: () => void };
}
const internals = (w: HanziWriter) => w as unknown as WriterInternals;

/**
 * Un trait est juste s'il suit les lignes médianes d'origine, comme toujours, ou celles de la police affichée, qui peuvent
 * s'en écarter. hanzi-writer a déjà peint le modèle avec les lignes de la police ; il ne relit ensuite `points` que pour corriger.
 */
function gradeOnBoth(writer: HanziWriter, original: StrokeData['medians'], shown: StrokeData['medians']): void {
  const { _character: character, _quiz: quiz } = internals(writer);
  if (!character || !quiz || original === shown) return;
  const gradeOn = (medians: StrokeData['medians']) =>
    character.strokes.forEach((s, i) => {
      s.points = medians[i].map(([x, y]) => ({ x, y }));
    });
  gradeOn(original);
  const fail = quiz._handleFailure.bind(quiz);
  quiz._handleFailure = (meta) => {
    const stroke = quiz._userStroke;
    const hints = quiz._options.showHintAfterMisses;
    let failedAgain = false;
    // Second essai sur le même trait : seule l'issue compte, sans erreur comptée ni indice.
    const outer = quiz._handleFailure;
    quiz._handleFailure = () => {
      failedAgain = true;
    };
    quiz._options.showHintAfterMisses = false;
    gradeOn(shown);
    try {
      quiz.endUserStroke();
    } finally {
      gradeOn(original);
      quiz._options.showHintAfterMisses = hints;
      quiz._handleFailure = outer;
    }
    if (!failedAgain) return;
    quiz._userStroke = stroke;
    fail(meta);
  };
}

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
  // Le dessin suit la taille de la zone (rotation, redimensionnement) sans recréer le writer : le SVG
  // garde son repère d'origine via viewBox, et hanzi-writer convertit le doigt avec getScreenCTM.
  const svg = root.querySelector('svg');
  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${options?.width ?? 0} ${options?.height ?? 0}`);
    svg.style.width = '100%';
    svg.style.height = '100%';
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
  let shown = o.data.medians;
  const outline = () => cssVar(o.outlineVar ?? '--line-soft');
  const { writer, root, release } = mountWriter(el, o.char, {
    width: o.size,
    height: o.size,
    padding: paddingFor(o.size),
    charDataLoader: async () => {
      const model = await traceModel(o.char, o.data);
      // Lue par hanzi-writer juste après, à la réception des données.
      if (model.width) internals(writer)._options.drawingWidth = model.width;
      shown = model.data.medians;
      return model.data;
    },
    showCharacter: false,
    showOutline: o.showOutline,
    strokeColor: ink(),
    outlineColor: outline(),
    drawingColor: ink(),
    drawingWidth: drawingWidth(o.size),
    highlightColor: cssVar('--danger'),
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

  // Le thème peut changer en pleine carte : on recolore sur place, sans perdre les traits déjà faits.
  const offTheme = onThemeChange(() => {
    void writer.updateColor('strokeColor', ink(), { duration: 0 });
    void writer.updateColor('drawingColor', ink(), { duration: 0 });
    void writer.updateColor('outlineColor', outline(), { duration: 0 });
    // Pas d'updateColor ici : il couperait un indice en cours d'animation. L'option est relue à chaque surlignage.
    internals(writer)._options.highlightColor = cssVar('--danger');
  });

  root.addEventListener('touchstart', onTouchStartCapture, { capture: true });
  window.addEventListener('touchcancel', abortStroke, { capture: true });
  window.addEventListener('pointercancel', abortStroke, { capture: true });
  window.addEventListener('blur', abortStroke);
  window.addEventListener('pagehide', abortStroke);
  document.addEventListener('visibilitychange', onVisibility);

  // Aucun rappel d'un writer détruit n'atteint la carte, même s'il arrive en retard.
  const quizOptions: Partial<QuizOptions> = {
    leniency: o.leniency,
    onCorrectStroke: (d) => {
      if (destroyed) return;
      current = d.strokeNum + 1;
      o.onCorrect({ nextIndex: current, totalMistakes: d.totalMistakes });
    },
    onMistake: (d) => {
      if (destroyed) return;
      o.onMistake({ strokeIndex: d.strokeNum, totalMistakes: d.totalMistakes, mistakesOnStroke: d.mistakesOnStroke });
    },
    onComplete: (d) => {
      if (destroyed) return;
      o.onComplete({ totalMistakes: d.totalMistakes });
    },
  };
  void writer.quiz(quizOptions).then(() => {
    // Détruit avant le démarrage du quiz : on n'arrête que CE writer (l'hôte peut déjà servir à un autre).
    if (destroyed) release();
    // Quiz prêt à recevoir des traits (état observable par les tests).
    else {
      gradeOnBoth(writer, o.data.medians, shown);
      root.dataset.quiz = 'pret';
    }
  });

  return {
    abortStroke,
    showNextStroke: () => {
      if (!destroyed && current < o.data.strokes.length) void writer.highlightStroke(current);
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      offTheme();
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

/** Affichage du modèle (comparaison), avec animation de l'ordre des traits. `color` est relue quand le thème change. */
export function createModelView(
  el: HTMLElement,
  char: string,
  data: StrokeData,
  o: { size: number; color: () => string },
): ModelView {
  let destroyed = false;
  const { writer, release } = mountWriter(el, char, {
    width: o.size,
    height: o.size,
    padding: paddingFor(o.size),
    charDataLoader: async () => (await traceModel(char, data)).data,
    showCharacter: true,
    showOutline: false,
    strokeColor: o.color(),
    strokeAnimationSpeed: 1.3,
    delayBetweenStrokes: 120,
  });
  const offTheme = onThemeChange(() => void writer.updateColor('strokeColor', o.color(), { duration: 0 }));
  return {
    animate: async () => {
      if (!destroyed) await writer.animateCharacter();
    },
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      offTheme();
      release();
    },
  };
}
