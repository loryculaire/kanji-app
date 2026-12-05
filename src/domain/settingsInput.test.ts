import { describe, expect, it } from 'vitest';
import { parseLeniency, parseNewPerDay } from './settingsInput';

describe('parseNewPerDay', () => {
  it('accepte les entiers de 0 à 200, « 007 » vaut 7', () => {
    expect(parseNewPerDay('20')).toBe(20);
    expect(parseNewPerDay('0')).toBe(0);
    expect(parseNewPerDay('200')).toBe(200);
    expect(parseNewPerDay('007')).toBe(7);
    expect(parseNewPerDay(' 5 ')).toBe(5);
  });
  it('refuse vide, négatif, décimale, hors bornes, texte', () => {
    for (const t of ['', '  ', '-1', '1,5', '1.5', '201', '1000', 'abc']) expect(parseNewPerDay(t)).toBeNull();
  });
});

describe('parseLeniency', () => {
  it('accepte virgule et point, bornes ]0 ; 3]', () => {
    expect(parseLeniency('1,3')).toBe(1.3);
    expect(parseLeniency('1.3')).toBe(1.3);
    expect(parseLeniency('3')).toBe(3);
    expect(parseLeniency('0,5')).toBe(0.5);
  });
  it('refuse vide, négatif, zéro, trop grand, « 007 », texte', () => {
    for (const t of ['', '-1', '0', '0,0', '3,1', '007', '1,3,4', 'x']) expect(parseLeniency(t)).toBeNull();
  });
});
