# AGENTS.md — Harnais Google Antigravity (Knit)

## 1. Architecture
- `knit-core/` (Rust 2021) : coffre `.md`, index YAML, watcher `notify` (`WriteGuard` XXH3), P2P Iroh (QUIC + Blobs BLAKE3), clés Ed25519.
- `knit-app/src-tauri/` (Tauri v2) : IPC async Tokio, tray, capabilities, updater signé Minisign.
- `knit-app/` (React 19, TS strict, Vite 8) : CodeMirror 6 Live Preview, CRDT Yjs, vues Doc-Driven (`note|kanban|table|calendar|canvas|slides|gallery`) + `ImageView`.
- `demo_vault/` : coffre démo Web Vite & banc d'essai syntaxique ; `docs/versions/` : SemVer, `BACKLOG.md`, sprints.
- `.knit/` : état **local** (clés, snapshots, trash) hors `.knit/AI_MEMORY.md` ; `.knitshare` : config YAML synchronisée.

## 2. Commandes Silencieuses (`*:ai`)
- Validation globale : `npm run check:ai`
- Linter (Clippy + Oxlint) : `npm run lint:ai`
- Typage (TS + Cargo check) : `npm run typecheck:ai`
- Tests (Rust + TS `tsx`) : `npm run test:ai`
- Versions (6 sources) : `npm run version:ai`
- Audit FinOps harnais : `npm run harness:audit`

## 3. Invariants Critiques (Hors Linter)
- **Markdown pur** : CommonMark/GFM + YAML sur disque ; zéro balise propriétaire ; médias `assets/` via Iroh Blobs (hors Yjs).
- **UI Sobre & Zéro Émoji** : aucun émoji dans code/UI/templates (`DuotoneIcon` `strokeWidth>=40` ou SVG) ; `forms.css` + `KnitSelect` (zéro `<select>` natif) ; `contextMenuStore` ; `<Tooltip>` (zéro tooltip OS).
- **Contrats Front** : types dans `knit-app/src/types/` (`index.ts`) ; vues dans `docTypeRegistry.ts` ; `Onglet = Fichier` (Agenda global en modale) ; Base64 via `encodingUtils.ts` (32 Ko).
- **Tests Desktop** : zéro Browser sur Drag&Drop OLE, Watcher ou IPC Tauri (`isTauriEnvironment()===false` en web) ; Browser réservé au DOM/CSS Web Vite (`:5173`).
- **Gouvernance (B-043)** : commits FR ; 6 versions alignées (`version:ai`) ; évolution format coffre -> sync `demo_vault/` + `init_templates.rs`.

## 4. Discipline Token-FinOps
- Démarrer par `docs/CODEBASE_MAP.md`, `.knit/AI_MEMORY.md` et `.agents/STATE.md`.
- Lire par plages (`<= 200` L) au-delà de 250 L ; éditer par diff (`edit_file`) ; zéro commentaire paraphrasant ; viser `< 300` L/module.

## 5. Routage `.agents/`
- `rules/` (`glob`) : `rust-tauri-p2p.md`, `frontend-arch.md`, `ui-ux-collab.md`, `markdown-vault.md`.
- `rules/` (`model_decision`) : `debug-mode.md`, `tauri-testing.md`, `release-b043.md`.
- `agents/` : `architect`, `ui-ux`, `developer`, `reviewer`, `security-auditor` (veto), `qa-tester`, `devsecops-ci`.
- `skills/` : `orchestrate` (Niv 0/1/2), `harness-audit`, `prompts-ia` (12 prompts par plages).

## 6. Garde-Fous Sécurité & Git
- Interdiction absolue de lire, afficher ou commiter `.env*` (hors `.env.example`), `*.key` ou `.knit/identity/*`.
- Interdiction de `git push --force` sur `main`/`master`, `git reset --hard`, `rm -rf` ou suppression de doc/backlog sans accord humain explicite.
