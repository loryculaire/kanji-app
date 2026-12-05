/** Cause d'un stockage inutilisable : téléphone plein, ou stockage refusé / inaccessible. */
export type StorageProblem = 'plein' | 'refuse';

/** Classe l'erreur d'ouverture ou de lecture de la base (erreurs Dexie et DOMException, enveloppées ou non). */
export function storageProblem(error: unknown): StorageProblem {
  let e: unknown = error;
  for (let depth = 0; e && depth < 5; depth++) {
    const { name, inner } = e as { name?: unknown; inner?: unknown };
    if (name === 'QuotaExceededError') return 'plein';
    e = inner;
  }
  return 'refuse';
}
