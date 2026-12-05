import type { ContentIndex } from '../../content/index';
import type { ElementId, Exercise, Rating, WordEntry } from '../../domain/types';

/** Ce que la séance donne à chaque carte, quel que soit l'exercice. */
export interface CardProps {
  elementId: ElementId;
  exercise: Exercise;
  content: ContentIndex;
  /** Mots du périmètre de la séance (exemples du verso). */
  pool: WordEntry[];
  /** Délai affiché sous chaque bouton ; vide en révision libre. */
  labels: Record<Rating, string>;
  /** Réponse en cours d'enregistrement : les boutons de note sont inactifs. */
  saving?: boolean;
  onRate: (r: Rating) => void;
}
