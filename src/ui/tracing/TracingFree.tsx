import { useEffect, useRef, useState } from 'react';
import type { StrokeData } from '../../domain/types';
import { paddingFor } from './hanziAdapter';
import { strokesLabel } from './labels';
import { traceModel } from './model';
import { cssVar, onThemeChange } from '../theme';
import './tracing.css';

type Pt = [number, number];

interface Props {
  char: string;
  data: StrokeData;
  onValidated: (drawing: string, strokeCount: number) => void;
}

/** Tracé libre au doigt, sans correction. Une instance par kanji (le parent change sa `key`). */
export function TracingFree({ char, data, onValidated }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Pt[][]>([]);
  const currentRef = useRef<{ id: number; points: Pt[] } | null>(null);
  const redrawRef = useRef<() => void>(() => {});
  const [count, setCount] = useState(0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    // Repère fixé à l'ouverture : si la zone change ensuite de taille (rotation), l'image est mise à
    // l'échelle par CSS et les points du doigt sont ramenés dans ce repère.
    const size = canvas.clientWidth;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d')!;
    let width = (size * 9) / 340;

    const redraw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = ctx.fillStyle = cssVar('--ink');
      const all = currentRef.current ? [...strokesRef.current, currentRef.current.points] : strokesRef.current;
      for (const s of all) {
        ctx.beginPath();
        if (s.length === 1) {
          ctx.arc(s[0][0], s[0][1], width / 2, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.moveTo(s[0][0], s[0][1]);
        for (const [x, y] of s.slice(1)) ctx.lineTo(x, y);
        ctx.stroke();
      }
    };
    redrawRef.current = redraw;
    const offTheme = onThemeChange(redraw);
    // Même épaisseur que le modèle montré ensuite, quand il en a une seule.
    let alive = true;
    void traceModel(char, data).then((model) => {
      if (!alive || !model.width) return;
      width = (model.width * (size - 2 * paddingFor(size))) / 1024;
      redraw();
    });

    const pos = (e: PointerEvent): Pt => {
      const r = canvas.getBoundingClientRect();
      const k = r.width > 0 ? size / r.width : 1;
      return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
    };
    // Abandonne le trait en cours (geste interrompu par le système, appli en arrière-plan…).
    const abort = () => {
      if (!currentRef.current) return;
      currentRef.current = null;
      redraw();
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      e.preventDefault();
      abort(); // un trait resté ouvert ne doit jamais bloquer le suivant
      canvas.setPointerCapture?.(e.pointerId);
      currentRef.current = { id: e.pointerId, points: [pos(e)] };
      setTouched(true);
      redraw();
    };
    const move = (e: PointerEvent) => {
      const cur = currentRef.current;
      if (!cur || cur.id !== e.pointerId) return;
      e.preventDefault();
      cur.points.push(pos(e));
      redraw();
    };
    const up = (e: PointerEvent) => {
      const cur = currentRef.current;
      if (!cur || cur.id !== e.pointerId) return;
      strokesRef.current.push(cur.points);
      currentRef.current = null;
      setCount(strokesRef.current.length);
      redraw();
    };
    const onVisibility = () => abort();
    // Comme hanzi-writer : le navigateur ne fabrique alors ni geste, ni clic, ni souris à partir du doigt.
    const noGesture = (e: TouchEvent) => e.preventDefault();

    canvas.addEventListener('touchstart', noGesture, { passive: false });
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', abort);
    window.addEventListener('touchcancel', abort);
    window.addEventListener('blur', abort);
    window.addEventListener('pagehide', abort);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      offTheme();
      canvas.removeEventListener('touchstart', noGesture);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', abort);
      window.removeEventListener('touchcancel', abort);
      window.removeEventListener('blur', abort);
      window.removeEventListener('pagehide', abort);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [char, data]);

  const undo = () => {
    strokesRef.current.pop();
    setCount(strokesRef.current.length);
    redrawRef.current();
  };
  const clear = () => {
    strokesRef.current = [];
    currentRef.current = null;
    setCount(0);
    redrawRef.current();
  };
  const validate = () => {
    onValidated(canvasRef.current!.toDataURL('image/png'), strokesRef.current.length);
  };

  return (
    <div className="tracing">
      <div className="tracing-fit">
        <div className="tracing-zone" data-testid="zone-trace" data-padding={0}>
          <canvas ref={canvasRef} className="tracing-host" />
        </div>
      </div>
      <p className="tracing-status" data-testid="etat-trace" aria-live="polite">
        {touched ? strokesLabel(count) : 'Trace librement, puis valide'}
      </p>
      <div className="tracing-row">
        <button type="button" onClick={undo} disabled={count === 0}>
          Annuler le trait
        </button>
        <button type="button" onClick={clear} disabled={count === 0}>
          Effacer
        </button>
        <button type="button" className="primary" onClick={validate} disabled={count === 0}>
          Valider
        </button>
      </div>
    </div>
  );
}
