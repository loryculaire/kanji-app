import { describe, expect, it } from 'vitest';
import { parseRoute, sessionHash } from './router';

describe('routes de séance', () => {
  it('lit une séance du calendrier et une révision libre', () => {
    expect(parseRoute('#seance/tout/lecture')).toEqual({ name: 'session', id: 'tout', exercise: 'lecture', free: false });
    expect(parseRoute('#libre/ab-12/kanji-kana')).toEqual({ name: 'session', id: 'ab-12', exercise: 'kanji-kana', free: true });
    expect(parseRoute('#seance/tout/all')).toMatchObject({ exercise: 'all' });
  });

  it('un exercice inconnu renvoie à l’accueil', () => {
    expect(parseRoute('#seance/tout/dessin')).toEqual({ name: 'home' });
  });

  it('l’ancien labo de tracé (#lab) n’existe plus : retour à l’accueil', () => {
    expect(parseRoute('#lab')).toEqual({ name: 'home' });
  });

  it('lit l’écran d’aide', () => {
    expect(parseRoute('#aide')).toEqual({ name: 'help' });
  });

  it('lit les écrans réglages, sauvegarde et à propos', () => {
    expect(parseRoute('#reglages')).toEqual({ name: 'settings' });
    expect(parseRoute('#sauvegarde')).toEqual({ name: 'backup' });
    expect(parseRoute('#a-propos')).toEqual({ name: 'about' });
  });

  it('sessionHash et parseRoute sont réciproques', () => {
    const h = sessionHash('5f3e-uuid', 'kana-kanji', true);
    expect(h).toBe('#libre/5f3e-uuid/kana-kanji');
    expect(parseRoute(h)).toEqual({ name: 'session', id: '5f3e-uuid', exercise: 'kana-kanji', free: true });
  });
});
