---
trigger: model_decision
description: Charger avant tout commit, git push, cadrage ou clôture de sprint, bump SemVer, ou ajout d'une fonctionnalité de format de coffre (B-043).
---

# Protocole Versions (6 Sources), Push `main` & Règle B-043

## 1. Alignement Strict des 6 Sources de Version
Avant chaque commit, push ou jalon de sprint, exécuter `npm run version:ai` pour garantir l'identité stricte de `X.Y.Z` sur :
1. `Cargo.toml` (`[workspace.package] version`)
2. `knit-core/Cargo.toml` (`version.workspace = true`)
3. `knit-app/src-tauri/Cargo.toml` (`version.workspace = true`)
4. `knit-app/src-tauri/tauri.conf.json` (`"version"`)
5. `package.json` (racine) & `knit-app/package.json` (`"version"`)
6. `knit-app/src/utils/version.ts` (`APP_VERSION`)
Aligner en parallèle `docs/versions/vX.Y.Z/CHANGELOG.md`, `SPRINT.md`, `docs/versions/VERSIONING.md` et `.knit/AI_MEMORY.md`.

## 2. Push sur `main` / `master`
- Mettre à jour les dépendances Rust/npm et valider les contrôles DevSecOps (`npm audit --audit-level=high`, `cargo audit`, `cargo deny`).
- Incrémenter le **PATCH** SemVer sur les 6 sources + changelog (sauf si le tag `vX.Y.Z` courant n'existe pas encore ou refus explicite) afin que le job CI `tag-if-needed` déclenche le workflow `Release`.

## 3. Synchronisation Continue B-043 & Backlog
- Toute nouvelle syntaxe Markdown, vue `type:`, bloc `knit-*`, propriété YAML ou média `assets/` DOIT être ajoutée dans `demo_vault/`, `docs/MARKDOWN_SPEC.md` et les templates coffre utilisateur (`knit-core/src/vault/harness/` et `init_templates.rs`).
- Toute nouvelle tâche/bug identifié est tracé dans `docs/versions/BACKLOG.md` ; ne jamais supprimer de doc existante sans ordre explicite.
