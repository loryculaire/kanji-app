import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { storageProblem } from './availability';

describe('storageProblem', () => {
  it('téléphone plein : QuotaExceededError, directe ou enveloppée par Dexie', () => {
    expect(storageProblem(new DOMException('x', 'QuotaExceededError'))).toBe('plein');
    expect(storageProblem(new Dexie.QuotaExceededError('x'))).toBe('plein');
    expect(storageProblem(new Dexie.OpenFailedError(new DOMException('x', 'QuotaExceededError')))).toBe('plein');
  });

  it('tout le reste : stockage refusé ou inaccessible', () => {
    expect(storageProblem(new Dexie.MissingAPIError())).toBe('refuse');
    expect(storageProblem(new Dexie.OpenFailedError(new DOMException('x', 'InvalidStateError')))).toBe('refuse');
    expect(storageProblem(new DOMException('x', 'SecurityError'))).toBe('refuse');
    expect(storageProblem(new Error('autre'))).toBe('refuse');
    expect(storageProblem(undefined)).toBe('refuse');
  });
});
