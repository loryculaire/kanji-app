import Dexie from 'dexie';
import { describe, expect, it, vi } from 'vitest';
import { StorageTimeoutError, storageProblem, withTimeout } from './availability';

describe('storageProblem', () => {
  it('téléphone plein : QuotaExceededError, directe ou enveloppée par Dexie', () => {
    expect(storageProblem(new DOMException('x', 'QuotaExceededError'))).toBe('plein');
    expect(storageProblem(new Dexie.QuotaExceededError('x'))).toBe('plein');
    expect(storageProblem(new Dexie.OpenFailedError(new DOMException('x', 'QuotaExceededError')))).toBe('plein');
  });

  it('autres erreurs de stockage : refusé ou inaccessible', () => {
    expect(storageProblem(new Dexie.MissingAPIError())).toBe('refuse');
    expect(storageProblem(new Dexie.OpenFailedError(new DOMException('x', 'InvalidStateError')))).toBe('refuse');
    expect(storageProblem(new DOMException('x', 'SecurityError'))).toBe('refuse');
  });

  it('base sans réponse : bloquée', () => {
    expect(storageProblem(new StorageTimeoutError())).toBe('bloque');
  });

  it('ce qui n’est pas une erreur de stockage : null (périmètre d’erreur)', () => {
    expect(storageProblem(new TypeError('x.localeCompare is not a function'))).toBeNull();
    expect(storageProblem(new Error('autre'))).toBeNull();
    expect(storageProblem(undefined)).toBeNull();
  });
});

describe('withTimeout', () => {
  it('laisse passer le résultat ou l’erreur à temps, rejette sinon', async () => {
    vi.useFakeTimers();
    try {
      await expect(withTimeout(Promise.resolve(1), 100)).resolves.toBe(1);
      await expect(withTimeout(Promise.reject(new Error('x')), 100)).rejects.toThrow('x');
      const lent = withTimeout(new Promise(() => {}), 100);
      const attente = expect(lent).rejects.toBeInstanceOf(StorageTimeoutError);
      await vi.advanceTimersByTimeAsync(100);
      await attente;
    } finally {
      vi.useRealTimers();
    }
  });
});
