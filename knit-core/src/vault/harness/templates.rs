//! Spécifications des 17 fichiers composant le harnais IA v2 d'un coffre Knit.

use crate::vault::init_templates as v1;

use super::managed::{render_hybrid_document, HarnessMarkerStyle};
use super::templates_specs as specs;
use super::HarnessFileStrategy;

#[derive(Debug, Clone)]
pub struct HarnessFileSpec {
    pub rel_path: &'static str,
    pub label: &'static str,
    pub description: &'static str,
    pub strategy: HarnessFileStrategy,
    pub marker_id: Option<&'static str>,
    pub marker_style: Option<HarnessMarkerStyle>,
    pub managed_body: String,
    pub full_content: String,
}

struct HybridInput<'a> {
    rel_path: &'static str,
    label: &'static str,
    description: &'static str,
    marker_id: &'static str,
    style: HarnessMarkerStyle,
    header: &'a str,
    managed_body: String,
    user_footer: &'a str,
}

fn hybrid_spec(input: HybridInput<'_>) -> HarnessFileSpec {
    let full_content = render_hybrid_document(
        input.header,
        input.marker_id,
        input.style,
        &input.managed_body,
        input.user_footer,
    );
    HarnessFileSpec {
        rel_path: input.rel_path,
        label: input.label,
        description: input.description,
        strategy: HarnessFileStrategy::ManagedBlock,
        marker_id: Some(input.marker_id),
        marker_style: Some(input.style),
        managed_body: input.managed_body,
        full_content,
    }
}

fn file_spec(
    rel_path: &'static str,
    label: &'static str,
    description: &'static str,
    content: &str,
) -> HarnessFileSpec {
    HarnessFileSpec {
        rel_path,
        label,
        description,
        strategy: HarnessFileStrategy::ManagedFile,
        marker_id: None,
        marker_style: None,
        managed_body: String::new(),
        full_content: content.to_string(),
    }
}

fn seed_spec(
    rel_path: &'static str,
    label: &'static str,
    description: &'static str,
    content: &str,
) -> HarnessFileSpec {
    HarnessFileSpec {
        rel_path,
        label,
        description,
        strategy: HarnessFileStrategy::SeedOnce,
        marker_id: None,
        marker_style: None,
        managed_body: String::new(),
        full_content: content.to_string(),
    }
}

/// Construit la liste canonique des fichiers du harnais pour un coffre donné.
/// Invariant : aucun émoji dans aucun template généré.
pub fn build_harness_specs(vault_name: &str) -> Vec<HarnessFileSpec> {
    let clean_name = if vault_name.trim().is_empty() {
        "Mon Coffre"
    } else {
        vault_name.trim()
    };

    let agents_body = format!(
        r#"## Socle Knit (géré automatiquement — coffre : {clean_name})
1. Markdown pur CommonMark / GFM + YAML frontmatter (`---`) ; zéro balise propriétaire.
2. Lire `.knitshare` (`nom`, `id`, `structure`, `conventions`) avant toute création massive.
3. Ne jamais synchroniser, versionner ou exposer de secrets dans `.knit/` (cache, corbeille, snapshots, état CRDT).
4. Médias dans `assets/` via `![légende](assets/fichier.ext)`.

## Discipline Token-FinOps & Zero-Waste
- Stabilité du préfixe : zéro date ou changelog volatile dans `AGENTS.md` (préserve le prompt caching).
- Lecture économe : cibler via `rg` puis lire par plages au-delà de 250 lignes ; éditer par diff ciblé.
- Chargement à la demande : lire `.knit/AI_MEMORY.md` uniquement en reprise/fin de lot (< 40 lignes).

## Règles, Skills & Sous-Agents (Divulgation Progressive)
- `.agents/rules/knit-markdown.md` : frontmatter, 7 vues (`note|kanban|table|calendar|canvas|slides|gallery`), 7 statuts B-054 (`[ ] [/] [x] [-] [?] [>] [!]`), `!p1..p3`, `@YYYY-MM-DD`, `@vault`, WikiLinks `[[note#sec|alias]]` / `^bloc`, Mermaid, HTML sécurisé.
- `.agents/rules/knit-dynamic-blocks.md` : fences `knit-toc`, `knit-files`, `knit-query`, `knit-tasks`, modèles `.knit/templates/` (`{{title}}`, `{{date}}`, `{{time}}`, `{{datetime}}`).
- `.agents/rules/knit-vault-hygiene.md` : frontière `.knit/` vs `.knitshare`, P2P/CRDT, sécurité et handoff.
- `.agents/rules/user-custom.md` : **vos conventions personnelles** (chargé par pertinence).
- `.agents/skills/` : `knit-vault`, `knit-views`, `knit-handoff`.
- `.agents/agents/` : `vault-editor` (fast), `vault-architect` (deep-reasoning)."#
    );

    let knit_body = format!(
        r#"## Architecture du Coffre ({clean_name})
- `.knitshare` : identité stable (`nom`, `id`, `version: 2`) et conventions partagées.
- `.knit/` : état strictement local (config, CRDT, snapshots, corbeille, `harness.json`, `AI_MEMORY.md`).
- `.agents/` : règles modulaires (`knit-*.md` + `user-custom.md`) et skills (`knit-vault`, `knit-views`, `knit-handoff`).
- `wiki/`, `projet/taches/`, `projet/sprints/`, `journal/`, `assets/` : dossiers standards.
- Référence complète des syntaxes : `.agents/rules/knit-markdown.md` et `.agents/rules/knit-dynamic-blocks.md`."#
    );

    vec![
        hybrid_spec(HybridInput {
            rel_path: "AGENTS.md",
            label: "Point d'entrée universel (AGENTS.md)",
            description: "Standard ouvert lu par la majorité des agents IA ; contient le socle géré et vos notes libres.",
            marker_id: "agents-core",
            style: HarnessMarkerStyle::HtmlComment,
            header: "# AGENTS.md — Harnais IA du Coffre Knit",
            managed_body: agents_body,
            user_footer: "## Notes & Directives Personnelles\n<!-- Ajoutez vos instructions propres sous cette ligne : Knit ne les écrasera jamais. -->",
        }),
        hybrid_spec(HybridInput {
            rel_path: "KNIT.md",
            label: "Vue d'ensemble Knit (KNIT.md)",
            description: "Résumé structurel du coffre et liens vers les règles modulaires.",
            marker_id: "knit-overview",
            style: HarnessMarkerStyle::HtmlComment,
            header: "# KNIT.md — Guide du Coffre",
            managed_body: knit_body,
            user_footer: "## Spécificités du Projet\n<!-- Espace libre préservé lors des mises à jour Knit. -->",
        }),
        file_spec(
            ".agents/rules/knit-markdown.md",
            "Règle : Markdown & 7 Vues",
            "Spécification CommonMark/GFM, YAML frontmatter, tâches B-054, WikiLinks, Mermaid et médias.",
            specs::rules_markdown(),
        ),
        file_spec(
            ".agents/rules/knit-dynamic-blocks.md",
            "Règle : Blocs Dynamiques & Modèles",
            "Fences knit-toc/files/query/tasks et variables des modèles .knit/templates/.",
            specs::rules_dynamic_blocks(),
        ),
        file_spec(
            ".agents/rules/knit-vault-hygiene.md",
            "Règle : Hygiène & Frontière Locale",
            "Séparation .knit/ local vs .knitshare partagé, sécurité zéro secret et protocole handoff.",
            specs::rules_vault_hygiene(),
        ),
        seed_spec(
            ".agents/rules/user-custom.md",
            "Règles Personnelles (user-custom.md)",
            "Vos règles métier et conventions d'équipe. Créé une fois, jamais écrasé par Knit.",
            specs::user_custom_seed(),
        ),
        file_spec(
            ".agents/skills/knit-vault/SKILL.md",
            "Skill : Édition de Coffre",
            "Workflow pas-à-pas pour créer et relier des notes propres dans Knit.",
            specs::skill_vault(),
        ),
        file_spec(
            ".agents/skills/knit-views/SKILL.md",
            "Skill : Vues Doc-Driven",
            "Recettes exactes pour Kanban, Tableau, Agenda, Canvas, Diaporama et Galerie.",
            specs::skill_views(),
        ),
        file_spec(
            ".agents/skills/knit-handoff/SKILL.md",
            "Skill : Handoff Mémoire",
            "Protocole de mise à jour de .knit/AI_MEMORY.md en fin de session.",
            specs::skill_handoff(),
        ),
        file_spec(
            ".agents/agents/vault-editor.md",
            "Agent : Éditeur Coffre (fast)",
            "Sous-agent d'édition Markdown chirurgicale, tâches B-054 et WikiLinks.",
            specs::agent_vault_editor(),
        ),
        file_spec(
            ".agents/agents/vault-architect.md",
            "Agent : Architecte Coffre (deep)",
            "Sous-agent de structuration du coffre, vues Doc-Driven et knit-query.",
            specs::agent_vault_architect(),
        ),
        hybrid_spec(HybridInput {
            rel_path: "CLAUDE.md",
            label: "Shim Claude Code (CLAUDE.md)",
            description: "Pointe Claude vers AGENTS.md et les règles modulaires .agents/.",
            marker_id: "claude-shim",
            style: HarnessMarkerStyle::HtmlComment,
            header: "# CLAUDE.md — Coffre Knit",
            managed_body: "Lire en priorité `AGENTS.md`, `.agents/rules/user-custom.md` et `.knitshare`.\nAppliquer les normes `.agents/rules/knit-markdown.md` et `.agents/rules/knit-dynamic-blocks.md`.\nProtéger `.knit/` (état local) et journaliser les jalons dans `.knit/AI_MEMORY.md`.".to_string(),
            user_footer: "## Directives Claude Spécifiques\n<!-- Ajouts personnels conservés. -->",
        }),
        hybrid_spec(HybridInput {
            rel_path: ".cursor/rules/knit.mdc",
            label: "Shim Cursor (.cursor/rules/knit.mdc)",
            description: "Règle MDC appliquée dans Cursor pointant vers le harnais .agents/.",
            marker_id: "cursor-shim",
            style: HarnessMarkerStyle::HtmlComment,
            header: "---\ndescription: Harnais Knit pour l'édition du coffre Markdown\nglobs: \"**/*.{md,markdown,canvas,yaml,yml}\"\nalwaysApply: true\n---\n\n# Knit — Règles Cursor",
            managed_body: "Suivre `AGENTS.md`, `.agents/rules/knit-markdown.md`, `.agents/rules/knit-dynamic-blocks.md` et `.agents/rules/user-custom.md`.\nConsulter `.knitshare` avant création et protéger `.knit/`.".to_string(),
            user_footer: "## Règles Cursor Personnelles\n<!-- Ajouts personnels conservés. -->",
        }),
        hybrid_spec(HybridInput {
            rel_path: ".github/copilot-instructions.md",
            label: "Shim GitHub Copilot",
            description: "Instructions Copilot pointant vers AGENTS.md et .agents/rules/.",
            marker_id: "copilot-shim",
            style: HarnessMarkerStyle::HtmlComment,
            header: "# GitHub Copilot — Coffre Knit",
            managed_body: "Respecter `AGENTS.md`, `.agents/rules/knit-markdown.md` et `.agents/rules/user-custom.md`.\nMarkdown pur + frontmatter YAML, médias dans `assets/`, zéro secret et zéro modification destructive de `.knit/`.".to_string(),
            user_footer: "## Notes Copilot\n<!-- Ajouts personnels conservés. -->",
        }),
        hybrid_spec(HybridInput {
            rel_path: ".windsurfrules",
            label: "Shim Windsurf (.windsurfrules)",
            description: "Directives Windsurf reliées au harnais .agents/.",
            marker_id: "windsurf-shim",
            style: HarnessMarkerStyle::HtmlComment,
            header: "# Windsurf — Coffre Knit",
            managed_body: "Appliquer `AGENTS.md`, `.agents/rules/knit-markdown.md`, `.agents/rules/knit-dynamic-blocks.md` et `.agents/rules/user-custom.md`.".to_string(),
            user_footer: "## Notes Windsurf\n<!-- Ajouts personnels conservés. -->",
        }),
        hybrid_spec(HybridInput {
            rel_path: ".clinerules",
            label: "Shim Cline / Roo (.clinerules)",
            description: "Directives Cline / Roo reliées au harnais .agents/.",
            marker_id: "cline-shim",
            style: HarnessMarkerStyle::HtmlComment,
            header: "# Cline / Roo — Coffre Knit",
            managed_body: "Appliquer `AGENTS.md`, `.agents/rules/knit-markdown.md` et `.agents/rules/user-custom.md`.\nLire `.knitshare` et préserver `.knit/`.".to_string(),
            user_footer: "## Notes Cline\n<!-- Ajouts personnels conservés. -->",
        }),
        hybrid_spec(HybridInput {
            rel_path: ".aider.conf.yml",
            label: "Shim Aider (.aider.conf.yml)",
            description: "Charge automatiquement AGENTS.md, KNIT.md et les règles utilisateur dans Aider.",
            marker_id: "aider-shim",
            style: HarnessMarkerStyle::HashComment,
            header: "# Configuration Aider — Coffre Knit",
            managed_body: "read:\n  - AGENTS.md\n  - KNIT.md\n  - .agents/rules/user-custom.md".to_string(),
            user_footer: "# Options Aider personnelles ci-dessous",
        }),
        hybrid_spec(HybridInput {
            rel_path: ".aiignore",
            label: "Exclusions IA (.aiignore)",
            description: "Protège les données locales, clés privées et artefacts lourds de l'indexation IA.",
            marker_id: "aiignore-core",
            style: HarnessMarkerStyle::HashComment,
            header: "# .aiignore — Protections d'accès pour agents IA",
            managed_body: ".knit/crdt-state/\n.knit/snapshots/\n.knit/cache/\n.knit/trash/\n.knit/harness-backups/\n.knit/identity/\n*.key\n*.pem\n.env\n.env.*\n!.env.example\n*.lock\n*-lock.*\n*.log\n*.zip\n*.tar.gz\nnode_modules/\ntarget/\ndist/\nbuild/\ncoverage/\n.next/".to_string(),
            user_footer: "# Exclusions personnelles ci-dessous",
        }),
        seed_spec(
            ".knit/AI_MEMORY.md",
            "Mémoire Agentique (.knit/AI_MEMORY.md)",
            "Registre local inter-sessions. Créé une fois, jamais écrasé par Knit.",
            v1::ai_memory_seed(),
        ),
    ]
}
