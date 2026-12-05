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

La spécification est dans `docs/spec.md`.
