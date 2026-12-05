/** Entier de 0 à 200 (mêmes bornes que le stockage), sinon null. « 007 » vaut 7. */
export function parseNewPerDay(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= 0 && n <= 200 ? n : null;
}

/** Nombre > 0 et ≤ 3, virgule ou point, sinon null. */
export function parseLeniency(text: string): number | null {
  if (!/^\d+([.,]\d+)?$/.test(text.trim())) return null;
  const n = Number(text.trim().replace(',', '.'));
  return n > 0 && n <= 3 ? n : null;
}
