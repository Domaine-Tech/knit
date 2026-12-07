//! Tests d'intégration du moteur de harnais IA (v2).

use std::fs;
use std::path::{Path, PathBuf};

use crate::vault::init::{init_vault, prepare_join_vault, InitVaultOptions};
use crate::vault::init_templates as v1;

use super::managed::{hash_normalized, normalize_newlines};
use super::templates::build_harness_specs;
use super::{
    ensure_vault_harness, inspect_vault_harness, reset_harness_file, set_harness_auto_update,
    sync_vault_harness, HarnessFileStatusKind, HarnessManifest, HarnessSyncAction, HarnessSyncMode,
    HARNESS_MANIFEST_REL,
};

fn temp_vault(label: &str) -> tempfile::TempDir {
    tempfile::Builder::new()
        .prefix(&format!("knit-harness-{label}-"))
        .tempdir()
        .expect("tempdir")
}

fn seed_minimal_vault(root: &Path, name: &str) {
    fs::write(
        root.join(".knitshare"),
        v1::knitshare_yaml(name, Some("11111111-2222-4333-8444-555555555555")),
    )
    .unwrap();
}

#[test]
fn fresh_vault_without_harness_gets_installed_and_is_idempotent() {
    let tmp = temp_vault("fresh");
    seed_minimal_vault(tmp.path(), "Coffre Alpha");

    let first = ensure_vault_harness(tmp.path(), None).expect("ensure 1");
    assert_eq!(first.action, HarnessSyncAction::Installed);
    assert_eq!(first.created.len(), 19);
    assert!(tmp.path().join("AGENTS.md").exists());
    assert!(tmp.path().join(".agents/rules/knit-markdown.md").exists());
    assert!(tmp.path().join(".agents/rules/user-custom.md").exists());
    assert!(tmp.path().join(".agents/skills/knit-views/SKILL.md").exists());
    assert!(tmp.path().join(".agents/agents/vault-editor.md").exists());
    assert!(tmp.path().join(".agents/agents/vault-architect.md").exists());
    assert!(tmp.path().join(".aiignore").exists());
    assert!(tmp.path().join(HARNESS_MANIFEST_REL).exists());

    // Fast-path O(1)
    let second = ensure_vault_harness(tmp.path(), None).expect("ensure 2");
    assert_eq!(second.action, HarnessSyncAction::UpToDate);
    assert!(second.created.is_empty());
    assert!(second.updated.is_empty());
}

#[test]
fn managed_block_updates_on_new_knit_version_while_preserving_user_notes() {
    let tmp = temp_vault("managed-block");
    seed_minimal_vault(tmp.path(), "Projet Beta");
    ensure_vault_harness(tmp.path(), None).unwrap();

    // L'utilisateur ajoute du texte libre en dehors du bloc géré
    let agents_path = tmp.path().join("AGENTS.md");
    let orig = fs::read_to_string(&agents_path).unwrap();
    let with_user = format!("{orig}\n- Règle d'équipe personnalisée : toujours tagger #release.\n");
    fs::write(&agents_path, &with_user).unwrap();

    // Simule une version antérieure du bloc géré dans le manifeste + sur disque
    let old_body = "## Ancien bloc v1.1\n- Ancienne instruction";
    let patched_doc = super::managed::replace_managed_block(
        &with_user,
        "agents-core",
        super::managed::HarnessMarkerStyle::HtmlComment,
        old_body,
    )
    .unwrap();
    fs::write(&agents_path, &patched_doc).unwrap();

    let manifest_path = tmp.path().join(HARNESS_MANIFEST_REL);
    let mut manifest: HarnessManifest =
        serde_json::from_str(&fs::read_to_string(&manifest_path).unwrap()).unwrap();
    manifest.knit_version = "1.1.0".into();
    manifest.harness_fingerprint = "old-fp".into();
    manifest
        .files
        .get_mut("AGENTS.md")
        .unwrap()
        .managed_hash = Some(hash_normalized(old_body));
    fs::write(&manifest_path, serde_json::to_string_pretty(&manifest).unwrap()).unwrap();

    let report = ensure_vault_harness(tmp.path(), None).unwrap();
    assert_eq!(report.action, HarnessSyncAction::Updated);
    assert!(report.updated.contains(&"AGENTS.md".to_string()));

    let after = fs::read_to_string(&agents_path).unwrap();
    assert!(after.contains("toujours tagger #release"));
    assert!(!after.contains("Ancien bloc v1.1"));
    assert!(after.contains("Socle Knit"));
}

#[test]
fn customized_managed_content_is_preserved_and_reported() {
    let tmp = temp_vault("custom");
    seed_minimal_vault(tmp.path(), "Coffre Gamma");
    ensure_vault_harness(tmp.path(), None).unwrap();

    // Modification d'un ManagedFile
    let rule_path = tmp.path().join(".agents/rules/knit-markdown.md");
    fs::write(&rule_path, "# Ma règle personnalisée\nNe pas écraser.\n").unwrap();

    // Modification DANS le bloc géré de KNIT.md
    let knit_path = tmp.path().join("KNIT.md");
    let knit_raw = fs::read_to_string(&knit_path).unwrap();
    fs::write(&knit_path, knit_raw.replace("Architecture du Coffre", "Architecture Perso")).unwrap();

    // Simule nouvelle version de Knit
    let manifest_path = tmp.path().join(HARNESS_MANIFEST_REL);
    let mut manifest: HarnessManifest =
        serde_json::from_str(&fs::read_to_string(&manifest_path).unwrap()).unwrap();
    manifest.harness_fingerprint = "old-fp".into();
    fs::write(&manifest_path, serde_json::to_string_pretty(&manifest).unwrap()).unwrap();

    let sync_rep = ensure_vault_harness(tmp.path(), None).unwrap();
    assert!(sync_rep
        .preserved_custom
        .contains(&".agents/rules/knit-markdown.md".to_string()));
    assert!(sync_rep.preserved_custom.contains(&"KNIT.md".to_string()));

    let status = inspect_vault_harness(tmp.path()).unwrap();
    let rule_st = status
        .files
        .iter()
        .find(|f| f.rel_path == ".agents/rules/knit-markdown.md")
        .unwrap();
    assert_eq!(rule_st.status, HarnessFileStatusKind::Customized);
    assert!(fs::read_to_string(&rule_path)
        .unwrap()
        .contains("Ma règle personnalisée"));
}

#[test]
fn reset_file_creates_backup_and_restores_managed_content() {
    let tmp = temp_vault("reset");
    seed_minimal_vault(tmp.path(), "Coffre Reset");
    ensure_vault_harness(tmp.path(), None).unwrap();

    let rule_path = tmp.path().join(".agents/rules/knit-markdown.md");
    fs::write(&rule_path, "# Custom Rule\n").unwrap();

    let rep = reset_harness_file(tmp.path(), ".agents/rules/knit-markdown.md", None).unwrap();
    assert_eq!(rep.backups.len(), 1);
    let backup_file = PathBuf::from(tmp.path()).join(&rep.backups[0]);
    assert!(backup_file.exists());
    assert_eq!(
        normalize_newlines(&fs::read_to_string(backup_file).unwrap()),
        "# Custom Rule\n"
    );
    assert!(fs::read_to_string(&rule_path)
        .unwrap()
        .contains("Normes Markdown & Vues Doc-Driven"));

    // SeedOnce ne peut jamais être réinitialisé
    assert!(reset_harness_file(tmp.path(), ".agents/rules/user-custom.md", None).is_err());
    // Chemin arbitraire refusé
    assert!(reset_harness_file(tmp.path(), "../secret.txt", None).is_err());
}

#[test]
fn auto_sync_respects_user_deleted_files_while_manual_reinstalls() {
    let tmp = temp_vault("deleted");
    seed_minimal_vault(tmp.path(), "Coffre Delete");
    ensure_vault_harness(tmp.path(), None).unwrap();

    let windsurf = tmp.path().join(".windsurfrules");
    fs::remove_file(&windsurf).unwrap();

    // Déclenche une sync auto (changement d'empreinte simulé)
    let manifest_path = tmp.path().join(HARNESS_MANIFEST_REL);
    let mut manifest: HarnessManifest =
        serde_json::from_str(&fs::read_to_string(&manifest_path).unwrap()).unwrap();
    manifest.harness_fingerprint = "old-fp".into();
    fs::write(&manifest_path, serde_json::to_string_pretty(&manifest).unwrap()).unwrap();

    let auto_rep = ensure_vault_harness(tmp.path(), None).unwrap();
    assert!(!windsurf.exists());
    assert!(auto_rep
        .skipped_deleted
        .contains(&".windsurfrules".to_string()));

    // Sync manuelle explicite réinstalle le fichier manquant
    let manual_rep =
        sync_vault_harness(tmp.path(), HarnessSyncMode::InstallOrUpdate, None).unwrap();
    assert!(windsurf.exists());
    assert!(manual_rep.created.contains(&".windsurfrules".to_string()));
}

#[test]
fn migrates_legacy_v1_vault_while_preserving_customized_legacy_files() {
    let tmp = temp_vault("legacy-v1");
    let vault_name = "Legacy Vault";
    seed_minimal_vault(tmp.path(), vault_name);

    // AGENTS.md intact v1 ; KNIT.md personnalisé par l'utilisateur
    fs::write(tmp.path().join("AGENTS.md"), v1::agents_md()).unwrap();
    fs::write(
        tmp.path().join("KNIT.md"),
        "# KNIT.md perso\nMes règles custom.\n",
    )
    .unwrap();
    fs::write(tmp.path().join("GUIDE_IA.md"), v1::guide_ia_md()).unwrap();

    let rep = ensure_vault_harness(tmp.path(), None).unwrap();
    assert_eq!(rep.action, HarnessSyncAction::Installed);
    assert!(rep.updated.contains(&"AGENTS.md".to_string()));
    assert!(rep.preserved_custom.contains(&"KNIT.md".to_string()));
    // GUIDE_IA.md legacy n'est pas supprimé
    assert!(tmp.path().join("GUIDE_IA.md").exists());
    assert!(fs::read_to_string(tmp.path().join("KNIT.md"))
        .unwrap()
        .contains("Mes règles custom."));
    assert!(fs::read_to_string(tmp.path().join("AGENTS.md"))
        .unwrap()
        .contains("knit:managed:start"));
}

#[test]
fn join_shell_is_skipped_until_replicated() {
    let tmp = temp_vault("join");
    prepare_join_vault(tmp.path(), "Partagé").unwrap();

    let rep = ensure_vault_harness(tmp.path(), None).unwrap();
    assert_eq!(rep.action, HarnessSyncAction::SkippedJoinShell);
    assert!(!tmp.path().join("AGENTS.md").exists());
    assert!(!tmp.path().join(HARNESS_MANIFEST_REL).exists());
}

#[test]
fn opt_out_at_init_disables_auto_install_and_auto_update_toggle_works() {
    let tmp = temp_vault("optout");
    init_vault(
        tmp.path(),
        &InitVaultOptions {
            vault_name: "Sans Kit".into(),
            create_default_structure: true,
            install_ai_kit: false,
            init_git: false,
            hue: 35,
            theme: "auto".into(),
        },
    )
    .unwrap();

    let rep = ensure_vault_harness(tmp.path(), None).unwrap();
    assert_eq!(rep.action, HarnessSyncAction::Disabled);
    assert!(!tmp.path().join("AGENTS.md").exists());

    // Activation manuelle ultérieure depuis les Paramètres
    let manual = sync_vault_harness(tmp.path(), HarnessSyncMode::InstallOrUpdate, None).unwrap();
    assert_eq!(manual.action, HarnessSyncAction::Installed);
    assert!(tmp.path().join("AGENTS.md").exists());

    let st = set_harness_auto_update(tmp.path(), false).unwrap();
    assert!(!st.auto_update);
}

#[test]
fn generated_templates_contain_zero_emojis() {
    for spec in build_harness_specs("Test Vault") {
        for ch in spec.full_content.chars() {
            let cp = ch as u32;
            let is_emoji = (0x1F300..=0x1FAFF).contains(&cp)
                || (0x2600..=0x27BF).contains(&cp)
                || (0xFE00..=0xFE0F).contains(&cp);
            assert!(
                !is_emoji,
                "Émoji interdit détecté dans {} : {:?}",
                spec.rel_path, ch
            );
        }
    }
}
