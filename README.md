# Kanji

Application web installable (PWA) de révision de kanji, entièrement en français et utilisable hors ligne.

## Commandes

- `npm run dev` : serveur de développement
- `npm test` : tests unitaires (Vitest)
- `npm run build` : construction dans `dist/`
- `npm run e2e -- --trace off` : tests de bout en bout (Playwright, construit puis lance `vite preview`)

Si Playwright ne trouve pas son Chromium, définir `PW_CHROMIUM_PATH` avec le chemin d'un Chromium installé (facultatif).

## Déploiement

Un push sur `main` lance `.github/workflows/deploy.yml` (tests, build, GitHub Pages).
L'app est servie sous `/kanji-app/`.

## Contenu (kanji, mots, tracés)

Outil en ligne de commande, indépendant de l'interface (`tools/content/`).

- `npm run content:fetch` : télécharge les sources aux commits figés dans `content/sources.lock.json`, vers `content/sources/` (ignoré par git).
- `npm run content:build -- --levels 5,4` : écrit `src/content/data/level-N.json` et `strokes-N.json`. Sort en code 1, sans rien écrire, s'il manque du français (`content/fr/level-N.json`, absent = vide) ou un tracé, si le français est invalide (entrée vide, plus de 3 sens, sens de plus de 6 mots) ou s'il contient un identifiant absent du contenu.
- `--draft <dossier>` : écrit dans ce dossier, tolère le français manquant et produit `todo-level-N.json` (sens anglais d'origine, par identifiant).

Niveau d'un kanji : `jlpt_new` de la source ; à défaut, repli sans ambiguïté sur l'ancien classement (`jlpt_old` 4 → N5, 3 → N4) ; `content/level-overrides.json` (`{ "kanji": { "<caractère>": <niveau> } }`, vide par défaut) prime sur le reste.
Corrections de source : `content/word-corrections.json` (tableau de `{ "from": "forme|lecture", "to": "forme|lecture", "note": "…" }`) réécrit les entrées mal orthographiées de la source avant le filtrage par kanji et le dédoublonnage (forme, lecture et kanji recalculés ; si la cible existe déjà, les deux entrées fusionnent au niveau le plus facile). Une correction dont le `from` n'existe dans aucun deck N1 à N5 fait échouer la construction. Corrections actuelles : 下る|さがる → 下がる, 楽む → 楽しむ, お金持ち|かねもち → お金持ち|おかねもち, 答 → 答え, 真中 → 真ん中, 終る → 終わる.

Un mot est écarté s'il est écrit en kana seuls, ou « bloqué » : par un kanji d'un niveau JLPT non chargé (`blockedByLevel`), ou par un kanji sans aucun niveau, même après repli (`blockedNoLevel`, à traiter via les surcharges).

### Chiffres pour `--levels 5,4`

| | N5 | N4 | Total |
|---|---|---|---|
| Kanji | 80 | 166 | 246 |
| Mots (hors mots d'un seul kanji) | 211 | 128 | 339 |

Mots d'un seul kanji, rattachés à leur kanji : 124 (答|こたえ, corrigé en 答え, n'en est plus un). Mots en kana seuls, exclus : 277. Mots bloqués par un kanji d'un niveau non chargé : 605. Mots bloqués par un kanji sans niveau : 29 (kanji concernés : 飴椅鍵可丈醤鹸誰碗無箸貼噛嘘痩坊匂挨拶噌凄喉叱濡頃). Tracés manquants : 0. Lignes CSV écartées pour lecture vide : 2.

### Ajouter un niveau

Le niveau est un paramètre : `--levels 5,4,3` charge N3 (kanji, mots, tracés), puis il faut rédiger `content/fr/level-3.json`.

Preuve N3 (mesure à part, `npm run content:build -- --levels 5,4,3 --draft /tmp/draft-n3`, aucun fichier du dépôt modifié) : avec N3 chargé, N5 = 80 kanji et 320 mots, N4 = 166 kanji et 318 mots, N3 = 367 kanji et 848 mots ; 309 mots d'un seul kanji, 519 en kana seuls, 1070 bloqués par niveau, 126 sans niveau ; 0 tracé manquant. Ces chiffres diffèrent de ceux de N5+N4 seuls, car charger N3 débloque des mots.

La spécification est dans `docs/spec.md`.
