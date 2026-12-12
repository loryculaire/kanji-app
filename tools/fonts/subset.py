"""Réduit une police japonaise (TTF) aux caractères de l'app et l'écrit en WOFF2 dans src/assets/fonts/.

Usage : python3 tools/fonts/subset.py <police.ttf> <nom-de-sortie>
Dépendances : pip install fonttools brotli
Les TTF d'origine viennent des paquets npm @expo-google-fonts/<police> (copies des fichiers de Google Fonts).
À relancer pour chaque police quand le contenu gagne des kanji.
"""
import glob
import json
import subprocess
import sys
import tempfile

chars = set()
for path in glob.glob('src/content/data/level-*.json'):
    data = json.load(open(path, encoding='utf-8'))
    for k in data['kanji']:
        chars.update(k['id'])
        for r in k.get('on', []) + k.get('kun', []):
            chars.update(r)
    for w in data['words']:
        chars.update(w['written'])
        chars.update(w['kana'])
chars.update(chr(c) for c in range(0x3041, 0x3097))
chars.update(chr(c) for c in range(0x30A1, 0x30FD))
chars.update('、。・ー〜々〇「」-.')
chars = {c for c in chars if ord(c) > 0x20}

src, name = sys.argv[1], sys.argv[2]
with tempfile.NamedTemporaryFile('w', suffix='.txt', encoding='utf-8') as f:
    f.write(''.join(sorted(chars)))
    f.flush()
    subprocess.run(
        ['pyftsubset', src, f'--text-file={f.name}', '--flavor=woff2', '--layout-features=', '--no-hinting',
         '--desubroutinize', f'--output-file=src/assets/fonts/{name}.woff2'],
        check=True,
    )
print(f'{name} : {len(chars)} caractères')
