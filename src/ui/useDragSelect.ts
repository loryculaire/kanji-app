import { useEffect, useRef, type RefObject } from 'react';

/** Distance (px) à partir de laquelle un mouvement compte comme un glissement. */
const SLOP = 8;
/** Appui immobile (ms) après lequel le glissement de sélection démarre dans toutes les directions. */
const LONG_PRESS = 350;

const cellAt = (x: number, y: number): string | null =>
  (document.elementFromPoint(x, y)?.closest('[data-k]') as HTMLElement | null)?.dataset.k ?? null;

/**
 * Sélection de plusieurs cases en glissant le doigt (ou la souris) sur les cellules `[data-k]` de `root`.
 * - Doigt : un glissement d'abord horizontal, ou un appui long, lance la sélection ; un glissement
 *   d'abord vertical fait défiler la page comme d'habitude.
 * - La première cellule touchée décide du sens : cochée, on décoche ; décochée, on coche.
 */
export function useDragSelect(
  root: RefObject<HTMLElement | null>,
  isChecked: (k: string) => boolean,
  setOne: (k: string, on: boolean) => void,
): void {
  const api = useRef({ isChecked, setOne });
  api.current = { isChecked, setOne };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let start: { x: number; y: number; k: string } | null = null;
    let mode: boolean | null = null; // non nul : glissement de sélection en cours
    let timer: ReturnType<typeof setTimeout> | undefined;
    let swallowClick = false;

    const begin = () => {
      if (!start || mode !== null) return;
      mode = !api.current.isChecked(start.k);
      api.current.setOne(start.k, mode);
      el.classList.add('dragging');
    };
    const visit = (x: number, y: number) => {
      const k = cellAt(x, y);
      if (k && mode !== null && el.contains(document.elementFromPoint(x, y))) api.current.setOne(k, mode);
    };
    const end = () => {
      clearTimeout(timer);
      const dragged = mode !== null;
      start = null;
      mode = null;
      el.classList.remove('dragging');
      return dragged;
    };

    const onTouchStart = (e: TouchEvent) => {
      end();
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const k = cellAt(t.clientX, t.clientY);
      if (!k) return;
      start = { x: t.clientX, y: t.clientY, k };
      timer = setTimeout(begin, LONG_PRESS);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!start) return;
      const t = e.touches[0];
      if (mode === null) {
        const dx = Math.abs(t.clientX - start.x);
        const dy = Math.abs(t.clientY - start.y);
        if (dx < SLOP && dy < SLOP) return;
        if (dy > dx) {
          end(); // défilement vertical : on laisse faire
          return;
        }
        clearTimeout(timer);
        begin();
      }
      if (e.cancelable) e.preventDefault();
      visit(t.clientX, t.clientY);
    };
    const onTouchEnd = (e: TouchEvent) => {
      // Après un glissement, pas de clic de synthèse : la première cellule ne doit pas rebasculer.
      if (end() && e.cancelable) e.preventDefault();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const k = cellAt(e.clientX, e.clientY);
      if (k) start = { x: e.clientX, y: e.clientY, k };
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!start) return;
      if (mode === null) {
        if (cellAt(e.clientX, e.clientY) === start.k) return;
        begin();
      }
      visit(e.clientX, e.clientY);
    };
    const onMouseUp = () => {
      if (end()) {
        swallowClick = true;
        setTimeout(() => (swallowClick = false), 0);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return;
      e.preventDefault();
      e.stopPropagation();
    };

    // L'appui long ne doit pas ouvrir le menu contextuel (Android), qui annulerait le geste.
    const onContextMenu = (e: Event) => {
      if (start || mode !== null) e.preventDefault();
    };
    el.addEventListener('contextmenu', onContextMenu);
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', end);
    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('click', onClick, true);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      end();
      el.removeEventListener('contextmenu', onContextMenu);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', end);
      el.removeEventListener('mousedown', onMouseDown);
      el.removeEventListener('click', onClick, true);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [root]);
}
