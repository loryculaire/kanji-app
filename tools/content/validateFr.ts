import type { FrFile } from '../../src/domain/types';

const MAX_SENSES = 3;
const MAX_WORDS_PER_SENSE = 6;

export function validateFr(fr: FrFile): string[] {
  const errors: string[] = [];
  for (const [section, entries] of [['kanji', fr.kanji], ['words', fr.words]] as const) {
    for (const [id, senses] of Object.entries(entries)) {
      const label = `${section} ${id}`;
      if (senses.length === 0 || senses.some((s) => s.trim() === '')) {
        errors.push(`${label} : entrée vide`);
        continue;
      }
      if (senses.length > MAX_SENSES) errors.push(`${label} : plus de ${MAX_SENSES} sens`);
      for (const s of senses) {
        if (s.trim().split(/\s+/).length > MAX_WORDS_PER_SENSE)
          errors.push(`${label} : sens de plus de ${MAX_WORDS_PER_SENSE} mots (« ${s} »)`);
      }
    }
  }
  return errors;
}
