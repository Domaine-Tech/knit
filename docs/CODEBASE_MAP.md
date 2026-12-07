# CODEBASE_MAP.md — Carte de Navigation IA (Knit)

> **TL;DR** : Index ultra-compact (< 120 lignes) généré par `node scripts/generate-map.mjs`.
> Lire ce fichier en **priorité absolue** avant toute recherche globale pour cibler directement le bon module.
> Régénérer après ajout/suppression de dossier : `npm run map:generate` (`--check` en CI).

## 1. Cartographie des Modules & Points d'Entrée

| Module / Dossier | Responsabilité (1 ligne) | Points d'Entrée Clés |
| :--- | :--- | :--- |
| `knit-core/src` | Bibliothèque Rust cœur : erreurs typées et réexports publics. | `lib.rs, error.rs` |
| `knit-core/src/vault` | Cycle de vie coffre, identité Ed25519, snapshots CRDT, assets, harnais IA v2. | `mod.rs, init.rs, init_templates.rs, walk.rs, config.rs, identity.rs, snapshot.rs` |
| `knit-core/src/vault/harness` | Harnais IA coffre versionné : blocs gérés, sync non destructive, migration v1->v2. | `mod.rs, sync.rs, inspect.rs, managed.rs, templates.rs, templates_specs.rs` |
| `knit-core/src/vault/tree` | Opérations FS sécurisées, anti path-traversal, renommage et corbeille. | `mod.rs, fs_ops.rs, path.rs, rename.rs, trash.rs` |
| `knit-core/src/watcher` | Surveillance FS notify avec triple garde anti-boucle WriteGuard (XXH3 + 100ms). | `mod.rs, guard.rs, service.rs` |
| `knit-core/src/markdown` | Indexation coffre, parsing YAML frontmatter, tâches B-054, liens, tags, recherche. | `mod.rs, vault_index.rs, frontmatter.rs, tasks.rs, calendar.rs, search.rs` |
| `knit-core/src/network` | Nœud P2P Iroh QUIC, Blobs BLAKE3, mDNS local, invitations, sessions et broadcast. | `mod.rs, node.rs, protocol.rs, session.rs, blobs.rs, mdns.rs, invitation.rs` |
| `knit-app/src-tauri/src` | Entrée Tauri v2 Desktop, tray système, plugins dialog/notification/updater. | `main.rs, lib.rs` |
| `knit-app/src-tauri/src/commands` | Commandes IPC async Tokio exposées au frontend React. | `mod.rs, vault.rs, markdown.rs, network.rs, watcher.rs, system.rs` |
| `knit-app/src` | Racine SPA React 19 / Vite 8 et shell principal. | `main.tsx, App.tsx, index.css` |
| `knit-app/src/types` | Source unique des contrats et types domaine TypeScript (zéro duplication). | `index.ts, vault.ts, views.ts, markdown.ts, network.ts, kanban.ts, crdt.ts, debug.ts` |
| `knit-app/src/crdt` | Gestionnaire Yjs LRU multi-documents et synchronisation binaire. | `index.ts, crdtManager.ts, crdtLru.test.ts` |
| `knit-app/src/stores` | Stores réactifs : coffre, onglets, réseau P2P, index YAML, menus, toasts, debug, undo. | `vaultStore.ts, tabStore.ts, networkStore.ts, frontmatterIndex.ts, contextMenuStore.ts, debugStore.ts` |
| `knit-app/src/hooks` | Hooks métier découplés (éditeur CM6, Kanban, Agenda, Canvas, Graphe, raccourcis). | `index.ts, useAppShell.ts, useCodeMirrorEditor.ts, useKanbanBoard.ts, useKnitShortcuts.ts, useDebugMode.ts` |
| `knit-app/src/utils` | Registre DocTypes, encodage Base64 32Ko, parseurs, sanitization HTML B-059, KnitSelect DOM. | `docTypeRegistry.ts, encodingUtils.ts, htmlSanitize.ts, knitSelect.ts, vaultTreeVisibility.ts, version.ts` |
| `knit-app/src/theme` | Tokens CSS (--knit-hue), formulaires unifiés forms.css et styles Live Preview CM6. | `forms.css, livePreview.css` |
| `knit-app/src/components/Editor` | Éditeur CodeMirror 6 Live Preview bijectif, widgets, autocomplétion, Mermaid, hover. | `autocomplete.ts, mermaidExtension.ts, HoverPreviewPortal.tsx` |
| `knit-app/src/components/Workspace` | Routage par onglet des vues Doc-Driven (DocumentPane) et split-view. | `DocumentPane.tsx` |
| `knit-app/src/components/Kanban` | Vue Kanban Markdown (## Colonnes / - [ ] Cartes) et Drag & Drop. | `KanbanView.tsx, KanbanColumn.tsx` |
| `knit-app/src/components/Table` | Vue Tableaux GFM typés, triés et filtrables. | `TableView.tsx` |
| `knit-app/src/components/Calendar` | Vue Agenda scoped (type: calendar) et modale Agenda Global (Ctrl+Shift+A). | `CalendarView.tsx, GlobalAgendaModal.tsx` |
| `knit-app/src/components/Canvas` | Vue Canvas spatial au format ouvert JSON-Canvas. | `CanvasView.tsx` |
| `knit-app/src/components/Slides` | Vue Diaporama Markdown (séparateurs ---). | `SlidesView.tsx` |
| `knit-app/src/components/Gallery` | Vue Galerie de cartes pilotée par frontmatter (cover, tags). | `GalleryView.tsx` |
| `knit-app/src/components/Graph` | Graphe relationnel local des WikiLinks et backlinks. | `GraphView.tsx` |
| `knit-app/src/components/Media` | Aperçu natif des médias assets/* (docType: image, sans bascule Source). | `ImageView.tsx` |
| `knit-app/src/components/Form` | Composants de formulaire unifiés (KnitSelect remplaçant <select> natif). | `KnitSelect.tsx` |
| `knit-app/src/components/Header` | Barre supérieure, actions coffre, présence pairs et bouton Debug global unique. | `Header.tsx` |
| `knit-app/src/components/Sidebar` | Arborescence virtualisée du coffre, recherche globale et avatars de présence. | `Sidebar.tsx, TreeNode.tsx` |
| `knit-app/src/components/Tabs` | TabBar permanente multi-onglets (aperçu vs permanent, clic molette). | `TabBar.tsx` |
| `knit-app/src/components/Debug` | Coque HUD unifiée B-056 pour inspecteurs multi-vues. | `ViewDebugHUDShell.tsx` |
| `knit-app/src/components/Icons` | Système vectoriel DuotoneIcon (zéro émoji UI). | `DuotoneIcon.tsx` |
| `demo_vault` | Coffre de démonstration embarqué en mode Web Vite (couverture B-043). | `accueil.md, live-preview.md, blocs-dynamiques.md, .knitshare` |
| `scripts` | Outils DevSecOps, dev watch local, wrappers silencieux *:ai, audit tokens et validation harnais. | `dev.mjs, ai-check.mjs, check-version.js, check-harness.mjs, generate-map.mjs` |
| `docs/versions` | Backlog global, méthodologie SemVer, sprints, changelogs et ADR détaillés. | `BACKLOG.md, VERSIONING.md, adr/, vX.Y.Z/` |
| `.agents` | Harnais natif Google Antigravity (rules, sous-agents isolés, skills FinOps, STATE). | `rules/*.md, agents/*.md, skills/*/SKILL.md` |
| `knit-app/src/components/{...}` | Composants UI transverses complémentaires. | `Common, ContextMenu, Modal, Network, Profile, StatusBar, Toast, Tooltip, Updater, Vault, Wizard` |

## 2. Sources de Vérité Rapides
- **Versions (6 sources)** : `Cargo.toml`, `knit-core/Cargo.toml`, `knit-app/src-tauri/{Cargo.toml,tauri.conf.json}`, `{.,knit-app}/package.json`, `knit-app/src/utils/version.ts`.
- **Mémoire & Sprints** : `.knit/AI_MEMORY.md` (ADR/releases), `.agents/STATE.md` (session active), `docs/versions/BACKLOG.md`.
- **Spécifications** : `docs/MARKDOWN_SPEC.md` (syntaxe coffre), `docs/UI_UX.md` (design system), `docs/ARCHITECTURE.md` (flux Rust/CRDT/P2P).
