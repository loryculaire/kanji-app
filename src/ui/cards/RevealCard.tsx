import { useState, type ReactNode } from 'react';
import { CardBack } from './CardBack';
import type { CardProps } from './cardProps';
import { RatingBar } from './RatingBar';
import './cards.css';

/** Carte à auto-évaluation : recto, « Montrer », puis verso et les quatre boutons. */
export function RevealCard({ front, prompt, card }: { front: ReactNode; prompt?: string; card: CardProps }) {
  const [shown, setShown] = useState(false);
  if (!shown) {
    return (
      <div className="card">
        {prompt && <p className="card-prompt">{prompt}</p>}
        <div className="card-front" data-testid="recto">
          {front}
        </div>
        <button type="button" className="btn btn-primary card-show" onClick={() => setShown(true)}>
          Montrer
        </button>
      </div>
    );
  }
  return (
    <div className="card">
      <CardBack element={card.elementId} content={card.content} pool={card.pool} />
      <RatingBar labels={card.labels} busy={card.saving} onRate={card.onRate} />
    </div>
  );
}
