# Guide de Développement & Commandes — Knit

> **TL;DR** : Point d'entrée développeur & commandes silencieuses Antigravity (`*:ai`).
> Pour un agent IA, privilégier toujours `npm run check:ai` (`lint:ai`, `typecheck:ai`, `test:ai`, `version:ai`) pour éviter les logs verbeux.
> En développement local humain : `npm run dev` / `.\dev.ps1` / `./dev.sh` (Tauri v2 watch complet sur `knit-app/src`, `src-tauri` et `knit-core`), `npm run dev:web` (Vite HMR `:5173`) ou `npm run dev:test` (tests continus).
> Lire le guide complet dans [COMMANDS.md](file:///d:/Dev/Repos/knit/COMMANDS.md) uniquement si besoin des raccourcis clavier Studio ou détails Cargo/Tauri CLI.

## Références Rapides
- Lanceur watch unifié : `scripts/dev.mjs` (`npm run dev`, `npm run dev:web`, `npm run dev:test`)
- Commandes silencieuses IA : `scripts/ai-check.mjs` (`npm run check:ai`)
- Référence complète & raccourcis clavier : `../COMMANDS.md`
