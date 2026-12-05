import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lock = JSON.parse(readFileSync(join(root, 'content', 'sources.lock.json'), 'utf8'));
const outDir = join(root, 'content', 'sources');

async function download(url: string): Promise<Buffer> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (e) {
    // fetch de Node n'emprunte pas toujours le proxy : repli sur curl.
    console.warn(`fetch a échoué (${(e as Error).message}), repli sur curl`);
    return execFileSync('curl', ['-fsSL', url], { maxBuffer: 64 * 1024 * 1024 });
  }
}

mkdirSync(outDir, { recursive: true });
for (const group of [lock.kanji, lock.vocabulary] as { files: Record<string, string> }[]) {
  for (const [name, url] of Object.entries(group.files)) {
    const data = await download(url);
    writeFileSync(join(outDir, name), data);
    console.log(`${name} : ${data.length} octets`);
  }
}
