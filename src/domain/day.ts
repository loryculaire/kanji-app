const DAY_START_HOUR = 4;

/** Journée d'étude locale 'AAAA-MM-JJ' ; elle change à 4 h, heure locale de l'appareil. */
export function studyDay(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < DAY_START_HOUR ? 1 : 0));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
