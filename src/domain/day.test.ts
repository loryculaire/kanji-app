import { describe, expect, it } from 'vitest';
import { studyDay } from './day';

describe('studyDay', () => {
  it('change de journée à 4 h locale', () => {
    expect(studyDay(new Date(2026, 11, 5, 3, 59))).toBe('2026-12-04');
    expect(studyDay(new Date(2026, 11, 5, 4, 0))).toBe('2026-12-05');
  });
  it('passe correctement les limites de mois et d’année', () => {
    expect(studyDay(new Date(2026, 0, 1, 2, 0))).toBe('2025-12-31');
    expect(studyDay(new Date(2026, 2, 1, 0, 30))).toBe('2026-02-28');
  });
});
