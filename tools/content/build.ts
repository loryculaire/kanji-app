import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FrFile, Level, StrokeData } from '../../src/domain/types';
import { assemble } from './assemble';
import { parseCorrections, unmatchedCorrections, type WordCorrection } from './corrections';
import { validateFr } from './validateFr';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const levels = (arg('--levels') ?? '5,4').split(',').map((s) => Number(s.trim())) as Level[];
if (levels.some((l) => ![1, 2, 3, 4, 5].includes(l))) {
  console.error('--levels attend des niveaux de 1 à 5, par exemple 5,4');
  process.exit(2);
}
const draftDir = arg('--draft');
const outDir = draftDir ? resolve(draftDir) : join(root, 'src', 'content', 'data');

const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const sources = join(root, 'content', 'sources');
if (!existsSync(join(sources, 'kanji.json'))) {
  console.error('Sources absentes : lancer npm run content:fetch');
  process.exit(2);
}
const kanjiData = readJson(join(sources, 'kanji.json'));
const decks: Record<number, string> = {};
const fr: Record<number, FrFile> = {};
for (const l of levels) {
  decks[l] = readFileSync(join(sources, `n${l}.csv`), 'utf8');
  const p = join(root, 'content', 'fr', `level-${l}.json`);
  fr[l] = existsSync(p) ? readJson(p) : { kanji: {}, words: {} };
  fr[l].kanji ??= {};
  fr[l].words ??= {};
}

const overridesPath = join(root, 'content', 'level-overrides.json');
const levelOverrides: Record<string, number> = existsSync(overridesPath)
  ? (readJson(overridesPath).kanji ?? {})
  : {};

// Corrections de source : chaque « from » doit exister dans au moins un deck (N1 à N5), chargé ou non.
const correctionsPath = join(root, 'content', 'word-corrections.json');
let corrections: WordCorrection[];
try {
  corrections = existsSync(correctionsPath) ? parseCorrections(readJson(correctionsPath)) : [];
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
const allDecks = [1, 2, 3, 4, 5]
  .map((l) => join(sources, `n${l}.csv`))
  .filter((p) => existsSync(p))
  .map((p) => readFileSync(p, 'utf8'));
const unmatched = unmatchedCorrections(allDecks, corrections);
if (unmatched.length) {
  console.error(
    `Corrections de source sans entrée correspondante (la source a-t-elle changé ?) : ${unmatched.join(' ')}\n` +
      'Mettre à jour content/word-corrections.json. Construction refusée : rien n\'a été écrit.',
  );
  process.exit(1);
}

const strokeDir = join(root, 'node_modules', 'hanzi-writer-data-jp');
const strokeCache = new Map<string, StrokeData | undefined>();
function strokesOf(c: string): StrokeData | undefined {
  if (!strokeCache.has(c)) {
    const p = join(strokeDir, `${c}.json`);
    strokeCache.set(c, existsSync(p) ? readJson(p) : undefined);
  }
  return strokeCache.get(c);
}

const { levels: built, report, todo } = assemble({
  kanjiData,
  decks,
  levels,
  fr,
  levelOverrides,
  corrections,
  hasStrokes: (c) => strokesOf(c) !== undefined,
});
const frErrors = levels.flatMap((l) => validateFr(fr[l]).map((e) => `N${l} ${e}`));

for (const l of built) {
  console.log(`N${l.level} : ${l.kanji.length} kanji, ${l.words.length} mots`);
}
console.log(
  `mots d'un seul kanji : ${report.solo} ; en kana seuls : ${report.kanaOnly} ; ` +
    `bloqués par un kanji d'un niveau JLPT non chargé : ${report.blockedByLevel.length} ; ` +
    `bloqués par un kanji sans niveau : ${report.blockedNoLevel.length}`,
);
console.log(`corrections de source appliquées : ${report.corrected}`);
console.log(`lignes CSV écartées (lecture vide) : ${report.skippedRows}`);
console.log(`entrées françaises à identifiant inconnu : ${report.unknownFr.length}`);
if (report.blockedNoLevel.length)
  console.log(`  sans niveau : ${report.blockedNoLevel.join(' ')}`);
if (report.unknownFr.length) console.log(`  inconnues : ${report.unknownFr.join(' ')}`);
console.log(`tracés manquants : ${report.missingStrokes.length} ${report.missingStrokes.join(' ')}`.trim());
console.log(`français manquant : ${report.missingFr.length}`);
console.log(`erreurs de français : ${frErrors.length}`);

const failed = report.missingFr.length + report.missingStrokes.length + frErrors.length + report.unknownFr.length > 0;
if (failed && !draftDir) {
  const show = (title: string, list: string[]) =>
    list.length && console.error(`\n${title} (${list.length}) :\n  ${list.join('\n  ')}`);
  show('Français manquant', report.missingFr);
  show('Tracés manquants', report.missingStrokes);
  show('Français invalide', frErrors);
  show('Français à identifiant inconnu', report.unknownFr);
  console.error('\nConstruction refusée : rien n\'a été écrit.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const write = (name: string, data: unknown) =>
  writeFileSync(join(outDir, name), JSON.stringify(data, null, 1) + '\n');
for (const l of built) {
  write(`level-${l.level}.json`, l);
  const strokes: Record<string, StrokeData> = {};
  for (const k of l.kanji) {
    const s = strokesOf(k.id);
    if (s) strokes[k.id] = { strokes: s.strokes, medians: s.medians };
  }
  write(`strokes-${l.level}.json`, strokes);
  if (draftDir) write(`todo-level-${l.level}.json`, todo[l.level]);
}
console.log(`écrit dans ${outDir}`);
