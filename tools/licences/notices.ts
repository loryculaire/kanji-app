// Textes de licence des bibliothèques incluses dans l'app construite (dist/), recopiés tels quels depuis
// node_modules. `npm run licences:build` régénère les fichiers ; un test vérifie qu'ils sont à jour.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');

/** Bibliothèques dont du code se retrouve dans dist/ : bundle de l'app, service worker, préchargement. */
export const LIBRARIES: { name: string; files: string[]; role: string }[] = [
  { name: 'react', files: ['LICENSE'], role: 'interface' },
  { name: 'react-dom', files: ['LICENSE'], role: 'interface' },
  { name: 'scheduler', files: ['LICENSE'], role: 'interface (inclus par react-dom)' },
  { name: 'dexie', files: ['LICENSE', 'NOTICE'], role: 'stockage IndexedDB' },
  { name: 'ts-fsrs', files: ['LICENSE'], role: 'calendrier de répétition espacée' },
  { name: 'hanzi-writer', files: ['LICENSE'], role: 'tracé des kanji' },
  { name: 'workbox-window', files: ['LICENSE'], role: 'mises à jour, côté page' },
  { name: 'workbox-core', files: ['LICENSE'], role: 'service worker' },
  { name: 'workbox-precaching', files: ['LICENSE'], role: 'service worker' },
  { name: 'workbox-routing', files: ['LICENSE'], role: 'service worker' },
  { name: 'workbox-strategies', files: ['LICENSE'], role: 'service worker' },
  { name: 'vite', files: ['LICENSE.md'], role: 'petit module de préchargement inséré au build' },
];

function version(name: string): string {
  return (JSON.parse(readFileSync(join(ROOT, 'node_modules', name, 'package.json'), 'utf8')) as { version: string }).version;
}

/** Texte d'un fichier de licence ; pour Vite, seule la licence de son propre code (pas celles de ses dépendances). */
function licenceText(name: string, file: string): string {
  const text = readFileSync(join(ROOT, 'node_modules', name, file), 'utf8');
  if (name === 'vite') return text.slice(0, text.indexOf('# Licenses of bundled dependencies')).trimEnd() + '\n';
  return text.endsWith('\n') ? text : text + '\n';
}

export function libraryNotices(): string {
  const parts = [
    "Bibliothèques incluses dans l'app Kanji, avec le texte de leur licence, recopié tel quel depuis le paquet npm.\n",
  ];
  for (const lib of LIBRARIES) {
    for (const file of lib.files) {
      parts.push(`\n======== ${lib.name} ${version(lib.name)} (${lib.role}) : ${file} ========\n\n${licenceText(lib.name, file)}`);
    }
  }
  return parts.join('');
}

export const NOTICE_FILES = ['licenses/bibliotheques.txt', 'public/licences/bibliotheques.txt'];

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const text = libraryNotices();
  for (const f of NOTICE_FILES) writeFileSync(join(ROOT, f), text);
  console.log(`Écrit : ${NOTICE_FILES.join(', ')}`);
}
