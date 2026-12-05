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
- `npm run content:build -- --levels 5,4` : écrit `src/content/data/level-N.json` et `strokes-N.json`. Sort en code 1, sans rien écrire, s'il manque du français (`content/fr/level-N.json`, absent = vide) ou un tracé, ou si le français est invalide (entrée vide, plus de 3 sens, sens de plus de 6 mots).
- `--draft <dossier>` : écrit dans ce dossier, tolère le français manquant et produit `todo-level-N.json` (sens anglais d'origine, par identifiant).

### Ajouter un niveau

Le niveau est un paramètre : `--levels 5,4,3` suffit à charger N3 (kanji, mots, tracés), puis il faut rédiger `content/fr/level-3.json`.
Preuve de bout en bout, `npm run content:build -- --levels 5,4,3 --draft /tmp/draft-n3` (aucun fichier du dépôt modifié) :

| Niveau | Kanji | Mots |
|---|---|---|
| N5 | 79 | 316 |
| N4 | 166 | 314 |
| N3 | 367 | 842 |

Mots d'un seul kanji rattachés à leur kanji : 307 ; mots en kana seuls exclus : 519 ; mots bloqués par un kanji d'un niveau non chargé : 1212 ; tracés manquants : 0.
Avec N5 et N4 seuls : 245 kanji, 331 mots, 124 mots d'un seul kanji, 277 en kana seuls, 642 bloqués.

La spécification est dans `docs/spec.md`.
