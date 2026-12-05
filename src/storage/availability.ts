import Dexie from 'dexie';

/** Cause d'un stockage inutilisable : téléphone plein, stockage refusé / inaccessible, ou qui ne répond pas. */
export type StorageProblem = 'plein' | 'refuse' | 'bloque';

/** Délai au-delà duquel une base qui ne répond pas est présentée comme bloquée. */
export const STORAGE_TIMEOUT_MS = 10_000;

export class StorageTimeoutError extends Error {
  constructor() {
    super('stockage sans réponse');
    this.name = 'StorageTimeoutError';
  }
}

/**
 * Classe une erreur de la base : null si ce n'est pas une erreur de stockage (bogue, donnée abîmée),
 * qui relève alors du périmètre d'erreur. Erreurs Dexie et DOMException, enveloppées ou non.
 */
export function storageProblem(error: unknown): StorageProblem | null {
  if (error instanceof StorageTimeoutError) return 'bloque';
  if (!(error instanceof Dexie.DexieError) && !(error instanceof DOMException)) return null;
  let e: unknown = error;
  for (let depth = 0; e && depth < 5; depth++) {
    const { name, inner } = e as { name?: unknown; inner?: unknown };
    if (name === 'QuotaExceededError') return 'plein';
    e = inner;
  }
  return 'refuse';
}

/** Rejette avec StorageTimeoutError si `p` ne se termine pas à temps. */
export function withTimeout<T>(p: Promise<T>, ms = STORAGE_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new StorageTimeoutError()), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}
