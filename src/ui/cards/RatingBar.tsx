import type { Rating } from '../../domain/types';
import { InfoTip } from '../InfoTip';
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
  /** Boutons proposés ; les autres sont masqués. Tous par défaut. */
  allowed?: Rating[];
  /** Enregistrement en cours : tous les boutons sont inactifs. */
  busy?: boolean;
  onRate: (r: Rating) => void;
}

export function RatingBar({ labels, suggested, allowed, busy = false, onRate }: Props) {
  return (
    <>
      <div className="rating-bar" role="group" aria-label="Note" aria-busy={busy} data-testid="notes">
        {ORDER.filter((r) => !allowed || allowed.includes(r)).map((r) => {
          const delay = labels[r];
          return (
            <button
              key={r}
              type="button"
              className={`rate rate-${r}${suggested === r ? ' rate-suggested' : ''}`}
              disabled={busy}
              aria-label={delay ? `${RATING_NAMES[r]} ${delay}` : RATING_NAMES[r]}
              onClick={() => onRate(r)}
            >
              <span className="rate-name">{RATING_NAMES[r]}</span>
              {delay && <span className="rate-delay">{delay}</span>}
            </button>
          );
        })}
      </div>
      <p className="tip-row">
        <InfoTip about="les notes" label="Comment me noter ?">
          Note-toi honnêtement : <b>À revoir</b> si tu ne savais pas, <b>Difficile</b> si tu as trouvé avec peine,{' '}
          <b>Correct</b> si tu as trouvé normalement (la note habituelle), <b>Facile</b> si c’était immédiat. Le délai
          sous chaque bouton est le temps avant que la carte revienne.
        </InfoTip>
      </p>
    </>
  );
}
