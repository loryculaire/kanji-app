import { describe, expect, it, vi } from 'vitest';
import { isHomeRoute, reloadOnHome, type ReloadTarget } from './reloadOnHome';

function fakeWindow(hash: string) {
  const listeners = new Set<() => void>();
  const win: ReloadTarget & { go: (h: string) => void } = {
    location: { hash, reload: vi.fn() },
    addEventListener: (_type, l) => void listeners.add(l),
    removeEventListener: (_type, l) => void listeners.delete(l),
    go(h) {
      win.location.hash = h;
      for (const l of [...listeners]) l();
    },
  };
  return { win, listeners };
}

describe('isHomeRoute', () => {
  it('accueil : hash vide ou « # » seulement', () => {
    expect(isHomeRoute('')).toBe(true);
    expect(isHomeRoute('#')).toBe(true);
    expect(isHomeRoute('#seance/tout/lecture')).toBe(false);
    expect(isHomeRoute('#reglages')).toBe(false);
  });
});

describe('reloadOnHome (nouvelle version active : rechargement seulement à l’accueil)', () => {
  it('à l’accueil : recharge tout de suite', () => {
    const { win } = fakeWindow('');
    reloadOnHome(win)();
    expect(win.location.reload).toHaveBeenCalledTimes(1);
  });

  it('en séance (second onglet, ou accueil quitté avant l’activation) : attend le retour à l’accueil', () => {
    const { win, listeners } = fakeWindow('#seance/tout/lecture');
    reloadOnHome(win)();
    expect(win.location.reload).not.toHaveBeenCalled();
    win.go('#libre/tout/lecture');
    win.go('#reglages');
    expect(win.location.reload).not.toHaveBeenCalled();
    win.go('');
    expect(win.location.reload).toHaveBeenCalledTimes(1);
    expect(listeners.size).toBe(0);
  });

  it('appelé deux fois hors de l’accueil : un seul rechargement au retour', () => {
    const { win } = fakeWindow('#selection-nouvelle');
    const onNeedReload = reloadOnHome(win);
    onNeedReload();
    onNeedReload();
    win.go('#');
    win.go('');
    expect(win.location.reload).toHaveBeenCalledTimes(1);
  });
});
