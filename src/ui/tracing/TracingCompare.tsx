import { useEffect, useRef } from 'react';
import type { StrokeData } from '../../domain/types';
import { createModelView, type ModelView } from './hanziAdapter';
import { strokesLabel } from './labels';
import { cssVar, cssVarAlpha } from '../theme';
import './tracing.css';

interface Item {
  char: string;
  data: StrokeData;
  /** Dessin de l'utilisateur ; absent de tous les éléments, seuls les modèles sont montrés (« Je ne sais pas »). */
  drawing?: string;
  strokeCount?: number;
}

interface Props {
  items: Item[];
  mode: 'side' | 'over';
}

// Fonctions stables : le modèle relit sa couleur quand le thème change, sans être recréé.
const inkColor = () => cssVar('--ink');
const overlayColor = () => cssVarAlpha('--danger', 0.45);

function Model({ char, data, color, register }: { char: string; data: StrokeData; color: () => string; register: (v: ModelView | null) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current!;
    const view = createModelView(host, char, data, { size: host.clientWidth, color });
    register(view);
    return () => {
      register(null);
      view.destroy();
    };
  }, [char, data, color, register]);
  return <div ref={hostRef} className="compare-model" />;
}

/** Dessins de l'utilisateur face au modèle, côte à côte ou superposés (ou modèle seul), avec l'ordre des traits rejouable. */
export function TracingCompare({ items, mode }: Props) {
  const views = useRef(new Map<number, ModelView>());
  const registers = useRef(new Map<number, (v: ModelView | null) => void>());
  const registerFor = (i: number) => {
    let r = registers.current.get(i);
    if (!r) {
      r = (v) => (v ? views.current.set(i, v) : views.current.delete(i));
      registers.current.set(i, r);
    }
    return r;
  };

  const modelOnly = items.every((it) => it.drawing === undefined);

  const animate = async () => {
    for (let i = 0; i < items.length; i++) {
      const v = views.current.get(i);
      if (v) await v.animate();
    }
  };

  return (
    <div className="compare" data-testid="comparaison" data-mode={modelOnly ? 'model' : mode}>
      {modelOnly && (
        <div className="compare-pair compare-models">
          {items.map((it, i) => (
            <div className="compare-box" key={`model-${i}`}>
              <small>modèle · {strokesLabel(it.data.strokes.length)}</small>
              <Model char={it.char} data={it.data} color={inkColor} register={registerFor(i)} />
            </div>
          ))}
        </div>
      )}
      {!modelOnly && items.map((it, i) => {
        const total = it.data.strokes.length;
        const drawn = it.strokeCount ?? 0;
        // Le PNG garde l'encre du moment : il sert de masque, et la couleur vient du thème (voir tracing.css).
        const mask = `url("${it.drawing}")`;
        const img = (
          <img
            className="compare-drawing"
            src={it.drawing}
            alt={`Ton tracé de ${it.char}`}
            style={{ WebkitMaskImage: mask, maskImage: mask }}
          />
        );
        return mode === 'side' ? (
          <div className="compare-pair" key={`side-${i}`}>
            <div className="compare-box">
              <small>toi · {strokesLabel(drawn)}</small>
              {img}
            </div>
            <div className="compare-box">
              <small>modèle · {strokesLabel(total)}</small>
              <Model char={it.char} data={it.data} color={inkColor} register={registerFor(i)} />
            </div>
          </div>
        ) : (
          <div className="compare-pair" key={`over-${i}`}>
            <div className="compare-box big">
              <small>
                toi · {strokesLabel(drawn)} · modèle · {strokesLabel(total)}
              </small>
              {img}
              <Model char={it.char} data={it.data} color={overlayColor} register={registerFor(i)} />
            </div>
          </div>
        );
      })}
      <div className="tracing-row">
        <button type="button" onClick={() => void animate()}>
          Ordre des traits
        </button>
      </div>
    </div>
  );
}
