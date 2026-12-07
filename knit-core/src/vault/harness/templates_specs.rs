//! Contenu des règles, skills et détection legacy v1 du harnais de coffre.
//! Invariant strict : zéro émoji dans tous les templates générés.

use super::managed::normalize_newlines;
use crate::vault::init_templates as v1;

pub fn rules_markdown() -> &'static str {
    r#"---
trigger: glob
globs:
  - "**/*.{md,markdown,canvas}"
description: Spécification Markdown pur Knit, YAML frontmatter, 7 vues Doc-Driven, tâches B-054 et médias.
---

# Normes Markdown & Vues Doc-Driven (Knit)

## 1. Markdown Pur & Frontmatter YAML
- Écrire exclusivement en CommonMark / GFM pur + frontmatter YAML (`---`).
- Zéro balise HTML propriétaire et zéro commentaire caché hors marqueurs gérés du harnais.
- Clés frontmatter standards : `type` (ou `knit_view`/`view`), `titre` (`title`), `statut` (`status`), `priorite` (`priority`), `assigne` (`assignee`), `tags`, `id`, `echeance` (`due_date`/`due`), `created`, `updated`, `cover`, `icon`.

## 2. Les 7 Vues Doc-Driven (`type:`)
- `note` (défaut) : éditeur Live Preview.
- `kanban` : sections `## Colonne` + cartes `- [ ] ...` (compatibilité lecture `kanban-plugin: basic` et `*.kanban.md`).
- `table` : tableau GFM typé, triable et filtrable.
- `calendar` : agenda scopé sur le dossier hôte (`@YYYY-MM-DD`).
- `canvas` : tableau spatial ouvert JSON-Canvas (bloc ```` ```canvas ```` ou `.canvas`).
- `slides` : diaporama découpé par séparateurs horizontaux `---`.
- `gallery` : grille de cartes pilotée par frontmatter (`cover:`, `tags:`) et `assets/`.

## 3. Tâches Étendues (7 Statuts) & Métadonnées Inline
- Statuts : `- [ ]` à faire · `- [/]` en cours · `- [x]` terminé · `- [-]` annulé · `- [?]` en attente · `- [>]` délégué/reporté · `- [!]` urgent/bloqué.
- Priorités inline : `!p1` (critique), `!p2` (haute), `!p3` (basse).
- Échéances : `@YYYY-MM-DD`, `@YYYY-MM-DD HH:mm`, `@YYYY-MM-DD HH:mm-HH:mm` ou `due: YYYY-MM-DD`.
- Assignations : `@collaborateur` ou `@vault` (tâche collective).

## 4. Navigation, Callouts, Mermaid, HTML Sécurisé & Médias
- WikiLinks : `[[Note]]`, `[[dossier/note|Alias]]`, `[[Note#Section]]`, `[[#Ancre]]`, `[[Note^bloc]]`.
- Tags hiérarchiques : `#projet/sprint-1`.
- Callouts GFM : `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`, `> [!IMPORTANT]`, `> [!CAUTION]`.
- Diagrammes Mermaid : fences ```` ```mermaid ```` sans styles CSS inline.
- HTML inline sécurisé autorisé : `<kbd>`, `<u>`, `<mark>`, `<sub>`, `<sup>`, `<br>`, `<details>`, `<summary>` (zéro `<script>`, `<iframe>`, `on*`).
- Médias : stocker les binaires dans `assets/` et référencer sur une ligne isolée `![légende](assets/fichier.ext)`.
"#
}

pub fn rules_dynamic_blocks() -> &'static str {
    r#"---
trigger: glob
globs:
  - "**/*.md"
description: Blocs dynamiques Live Preview (knit-toc, knit-files, knit-query, knit-tasks) et modèles .knit/templates/.
---

# Blocs Dynamiques & Modèles (Knit)

Les fences `knit-*` sont des projections temps réel en mémoire : ne jamais écrire de rendu HTML statique sur disque à leur place.

## 1. Blocs Dynamiques Supportés
- ```` ```knit-toc ```` (`/sommaire`) : table des matières live (`depth: 3`, `collapsible: true`).
- ```` ```knit-files ```` (`/fichiers`) : index automatique d'un dossier (`folder: "wiki"`, `sort: updated desc`, `limit: 10`, `layout: table`).
- ```` ```knit-query ```` (`/requete`) : requête sur propriétés YAML (`from: "projet"`, `where: statut != "termine"`, `sort: priorite desc`, `columns: [titre, statut, priorite, assigne, echeance]`).
- ```` ```knit-tasks ```` (`/taches-globales`) : agrégateur de tâches (`from: "projet"`, `status: todo`, `group_by: file`).

## 2. Modèles de Notes (`.knit/templates/`)
- Les modèles personnalisés vivent en `.md` dans `.knit/templates/`.
- Variables reconnues lors de la création : `{{title}}`, `{{date}}`, `{{time}}`, `{{datetime}}`.
- Note quotidienne (`Ctrl+Shift+J`) : créée par défaut dans `journal/YYYY-MM-DD.md`.
"#
}

pub fn rules_vault_hygiene() -> &'static str {
    r#"---
trigger: model_decision
description: Frontière locale .knit/ vs partagée .knitshare, sécurité P2P/CRDT et mémoire inter-sessions.
---

# Hygiène Coffre, Frontière Locale & Sécurité

## 1. Partagé vs Strictement Local
- **Synchronisé (P2P / Git)** : notes `.md`, `.canvas`, `assets/`, `.knitshare`, `AGENTS.md`, `KNIT.md`, `.agents/`.
- **Strictement local (`.knit/`)** : `config.yaml`, `crdt-state/`, `snapshots/`, `cache/`, `trash/`, `harness.json`, `harness-backups/`, `AI_MEMORY.md`.
- L'identité et les clés Ed25519 de la personne vivent dans le répertoire applicatif Knit, jamais dans le coffre.

## 2. `.knitshare` & Intégrité
- `.knitshare` porte le `nom`, l'`id` stable (`version: 2`), la `structure` et les `conventions` (statuts, priorités, `format_id`).
- Lire `.knitshare` avant de proposer une structure ou un statut de tâche.
- Ne jamais modifier l'`id` d'un coffre existant ni exposer de secrets, clés ou tokens dans des notes partagées.

## 3. Protocole de Fin de Session
- Maintenir `.knit/AI_MEMORY.md` concis (50 à 70 lignes max : Décisions, Historique récent, Tâches actives).
"#
}

pub fn user_custom_seed() -> &'static str {
    r#"---
trigger: model_decision
description: Conventions métier, ton rédactionnel et préférences utilisateur propres à ce coffre.
---

# Règles Personnelles du Coffre

> Ce fichier vous appartient : Knit le crée une seule fois et ne le modifie jamais lors des mises à jour.
> Ajoutez ici vos conventions éditoriales, ton de rédaction, taxonomie de tags ou règles métier.

## Conventions d'Équipe & Ton
- Langue principale : français.
- Privilégier des titres courts et des WikiLinks explicites entre notes liées.

## Structure & Tags Personnalisés
- (Complétez selon vos dossiers et tags habituels.)
"#
}

pub fn skill_vault() -> &'static str {
    r#"---
name: knit-vault
description: Créer, organiser et relier des notes dans un coffre Knit en Markdown pur.
---

# Skill : Édition de Coffre Knit

1. Lire `.knitshare` (structure et conventions) et `.agents/rules/user-custom.md`.
2. Choisir le bon dossier (`wiki/`, `projet/taches/`, `projet/sprints/`, `journal/`, `assets/`).
3. Rédiger un frontmatter YAML propre (`type`, `titre`, `statut`, `tags`, `echeance`) sans balise propriétaire.
4. Relier les notes connexes avec `[[NomNote]]` ou `[[dossier/note|Alias]]`.
5. Vérifier qu'aucun secret ou chemin absolu machine n'est écrit dans une note partagée.
"#
}

pub fn skill_views() -> &'static str {
    r#"---
name: knit-views
description: Produire des documents valides pour les 7 vues Doc-Driven de Knit.
---

# Skill : Vues Doc-Driven Knit

- **Kanban** (`type: kanban`) : titres `## Nom Colonne` + cartes `- [ ] Titre !p2 @collab @YYYY-MM-DD` (sous-puces indentées préservées).
- **Tableau** (`type: table`) : tableau GFM standard `| Col 1 | Col 2 |` avec ligne séparatrice `| --- | --- |`.
- **Agenda** (`type: calendar`) : agrège automatiquement les `@YYYY-MM-DD` et plages `HH:mm-HH:mm` du dossier hôte.
- **Canvas** (`type: canvas`) : bloc ```` ```canvas ```` JSON-Canvas (`nodes`, `edges`) ou fichier `.canvas`.
- **Diaporama** (`type: slides`) : séparer chaque diapositive par `---` sur une ligne isolée.
- **Galerie** (`type: gallery`) : définir `cover: assets/image.png` et `tags: [...]` dans le frontmatter des fiches.
"#
}

pub fn skill_handoff() -> &'static str {
    r#"---
name: knit-handoff
description: Mettre à jour le tampon local .knit/AI_MEMORY.md (< 40 lignes) en fin de lot.
---

# Skill : Handoff Mémoire Coffre (Tampon Compact)

1. Lire `.knit/AI_MEMORY.md` à la demande (uniquement en début/fin de lot).
2. Mettre à jour les 4 rubriques en remplaçant l'état obsolète (ne pas empiler un journal infini) :
   - Objectif actif
   - Décisions (courtes)
   - Tâches actives (`- [ ]` / `- [x]`)
   - Prochaine étape immédiate
3. Rester sous 40 lignes (~300 tokens), zéro secret ou clé privée.
"#
}

pub fn agent_vault_editor() -> &'static str {
    r#"---
name: vault-editor
description: Édition chirurgicale des notes Markdown, tâches B-054 et WikiLinks du coffre.
tier: fast
max_output_tokens: 250
---

# Sous-Agent : `vault-editor`

1. Lire `.knitshare` et `.agents/rules/user-custom.md` avant création/édition.
2. Éditer par diff ciblé en Markdown pur CommonMark/GFM (zéro balise propriétaire, zéro émoji).
3. Respecter le frontmatter YAML, les 7 statuts B-054 (`[ ] [/] [x] [-] [?] [>] [!]`) et `[[WikiLinks]]`.
4. Retour compact : `STATUS | CHANGED_FILES | RISKS | NEXT_ACTION`.
"#
}

pub fn agent_vault_architect() -> &'static str {
    r#"---
name: vault-architect
description: Conception de structure du coffre, vues Doc-Driven complexes et requêtes knit-query.
tier: deep-reasoning
max_output_tokens: 250
---

# Sous-Agent : `vault-architect`

1. Structurer les dossiers (`wiki/`, `projet/taches/`, `projet/sprints/`, `journal/`, `assets/`) selon `.knitshare`.
2. Concevoir les vues `kanban`, `table`, `calendar`, `canvas`, `slides`, `gallery` et blocs `knit-*` sans HTML statique.
3. Auditer la cohérence des liens, tags hiérarchiques et conventions d'équipe avant validation.
4. Retour compact : `STATUS | CHANGED_FILES | RISKS | NEXT_ACTION`.
"#
}

/// Détecte si un fichier legacy v1 sur disque n'a jamais été personnalisé par l'utilisateur.
pub fn is_unmodified_legacy_v1(rel_path: &str, vault_name: &str, disk_content: &str) -> bool {
    let norm_disk = normalize_newlines(disk_content).trim().to_string();
    let expected: Option<String> = match rel_path {
        "KNIT.md" => Some(v1::knit_md(vault_name)),
        "CLAUDE.md" => Some(v1::claude_md().to_string()),
        ".cursor/rules/knit.mdc" => Some(v1::cursor_mdc().to_string()),
        "AGENTS.md" => Some(v1::agents_md().to_string()),
        ".github/copilot-instructions.md" => Some(v1::copilot_instructions().to_string()),
        ".windsurfrules" => Some(v1::windsurf_rules().to_string()),
        ".clinerules" => Some(v1::clinerules().to_string()),
        ".aider.conf.yml" => Some(v1::aider_conf().to_string()),
        _ => None,
    };
    match expected {
        Some(tpl) => normalize_newlines(&tpl).trim() == norm_disk,
        None => false,
    }
}
