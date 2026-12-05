import type { Rating } from '../../domain/types';
import './cards.css';

const ORDER: Rating[] = ['again', 'hard', 'good', 'easy'];
export const RATING_NAMES: Record<Rating, string> = {
  again: 'À revoir',
  hard: 'Difficile',
  good: 'Correct',
  easy: 'Facile',
};

interface Props {
  /** Délai avant la prochaine présentation, par bouton ; une chaîne vide n'affiche rien. */
  labels: Record<Rating, string>;
  /** Bouton mis en avant (note proposée par une correction automatique). */
  suggested?: Rating;
  /** Boutons utilisables ; les autres sont désactivés. Tous par défaut. */
  allowed?: Rating[];
  /** Enregistrement en cours : tous les boutons sont inactifs. */
  busy?: boolean;
  onRate: (r: Rating) => void;
}

export function RatingBar({ labels, suggested, allowed, busy = false, onRate }: Props) {
  return (
    <div className="rating-bar" role="group" aria-label="Note" aria-busy={busy} data-testid="notes">
      {ORDER.map((r) => {
        const delay = labels[r];
        return (
          <button
            key={r}
            type="button"
            className={`rate rate-${r}${suggested === r ? ' rate-suggested' : ''}`}
            disabled={busy || (allowed ? !allowed.includes(r) : false)}
            aria-label={delay ? `${RATING_NAMES[r]} ${delay}` : RATING_NAMES[r]}
            onClick={() => onRate(r)}
          >
            <span className="rate-name">{RATING_NAMES[r]}</span>
            {delay && <span className="rate-delay">{delay}</span>}
          </button>
        );
      })}
    </div>
  );
}
