import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LIBRARIES, libraryNotices, NOTICE_FILES } from './notices';

const ROOT = join(import.meta.dirname, '..', '..');
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), 'utf8');

describe('licences fournies avec l’app et le dépôt', () => {
  it('textes des tracés (Arphic PL, LGPL, COPYING) : copies exactes de hanzi-writer-data-jp, à la racine et dans l’app', () => {
    for (const f of ['ARPHICPL.TXT', 'LGPL.txt', 'COPYING.txt']) {
      const original = read('node_modules', 'hanzi-writer-data-jp', 'licenses', f);
      expect(read('licenses', f), f).toBe(original);
      expect(read('public', 'licences', f), f).toBe(original);
    }
  });

  it('bibliotheques.txt est à jour (sinon : npm run licences:build)', () => {
    const attendu = libraryNotices();
    for (const f of NOTICE_FILES) expect(read(f), f).toBe(attendu);
  });

  it('chaque dépendance d’exécution du package.json est listée', () => {
    const deps = Object.keys((JSON.parse(read('package.json')) as { dependencies: Record<string, string> }).dependencies);
    const listed = LIBRARIES.map((l) => l.name);
    for (const d of deps) expect(listed, d).toContain(d);
  });

  it('NOTICE.md et « À propos » citent les versions installées des bibliothèques', () => {
    const notice = read('NOTICE.md');
    const about = read('src', 'ui', 'screens', 'About.tsx');
    for (const name of ['react', 'dexie', 'ts-fsrs', 'hanzi-writer', 'workbox-window', 'vite']) {
      const v = (JSON.parse(read('node_modules', name, 'package.json')) as { version: string }).version;
      expect(notice, name).toContain(`| ${v}`);
      expect(about, name).toContain(`'${v}'`);
    }
  });

  it('NOTICE.md et « À propos » renvoient vers les copies locales', () => {
    const notice = read('NOTICE.md');
    const about = read('src', 'ui', 'screens', 'About.tsx');
    for (const f of ['ARPHICPL.TXT', 'LGPL.txt', 'COPYING.txt', 'bibliotheques.txt']) {
      expect(notice).toContain(`(licenses/${f})`);
      expect(about).toContain(`'${f}'`);
    }
    expect(notice).not.toContain('raw.githubusercontent.com');
    expect(about).not.toContain('raw.githubusercontent.com');
  });
});
