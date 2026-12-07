---
trigger: glob
globs:
  - "**/*.{md,yaml,yml}"
  - "demo_vault/**"
description: Spécification Markdown pur Knit, frontmatter YAML, 7 statuts de tâches B-054 et blocs dynamiques Dataview.
---

# Intégrité Markdown Pur, YAML & Normes de Coffre

## 1. Markdown Pur & Frontmatter YAML
- Fichiers `.md` en CommonMark / GFM pur ; zéro balise HTML propriétaire ou commentaire caché sur disque ; préserver sauts de ligne et indentation CodeMirror 6.
- Conserver la validité et l'ordre des clés du frontmatter `---` (`type:`, `id:`, `titre:`, `statut:`, `priorite:`, `tags:`).

## 2. Tâches Étendues (B-054) & Vues Doc-Driven
- 7 statuts reconnus : `- [ ]` (à faire), `- [/]` (en cours), `- [x]` (fait), `- [-]` (annulé), `- [?]` (question), `- [>]` (reporté), `- [!]` (urgent).
- Métadonnées inline : priorités `!p1..!p3`, échéances `@YYYY-MM-DD[ HH:mm[-HH:mm]]`, assignations `@collaborateur` ou `@vault`.
- Vues `type:` : `note`, `kanban` (`## Colonne` + `- [ ]`), `table` (GFM), `calendar` (agenda scoped dossier), `canvas` (JSON-Canvas), `slides` (`---`), `gallery` (`cover:`/`tags:`).

## 3. Blocs Dynamiques, Mermaid & Médias
- Fences projetées en mémoire (`vaultStore.queryFiles()` / `frontmatterIndex`, zéro HTML écrit sur disque) : ```` ```knit-toc ```` (`/sommaire`), ```` ```knit-files ```` (`/fichiers`), ```` ```knit-query ```` (`/requete`), ```` ```knit-tasks ```` (`/taches-globales`).
- Mermaid : fences ```` ```mermaid ```` sobres sans styles CSS inline (thème lié à `--knit-hue`).
- Médias : `![légende](assets/fichier.ext)` sur une ligne isolée ; binaires stockés dans `assets/`.
