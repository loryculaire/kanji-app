import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import './infotip.css';

interface Props {
  /** Sujet de l'aide, lu par les lecteurs d'écran : « Aide : <about> ». */
  about: string;
  /** Texte visible à côté du « ? » (facultatif). */
  label?: string;
  children: ReactNode;
}

/**
 * Bulle d'aide : un bouton « ? » qui déplie une courte explication sous lui. Au doigt il n'y a pas de
 * survol, donc on touche pour ouvrir ; un toucher ailleurs ou Échap referme.
 */
export function InfoTip({ about, label, children }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    // Au clic et non à l'appui : refermer à l'appui déplacerait la page sous le doigt avant que le clic n'arrive.
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!button.current?.contains(t) && !note.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('click', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span className="tip">
      <button
        ref={button}
        type="button"
        className={`tip-btn${open ? ' on' : ''}`}
        aria-label={`Aide : ${about}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="tip-q" aria-hidden="true">
          ?
        </span>
        {label && <span className="tip-label">{label}</span>}
      </button>
      {open && (
        <span ref={note} id={id} role="note" className="tip-note">
          {children}
        </span>
      )}
    </span>
  );
}
