//! Synchronisation et réinitialisation du harnais IA de coffre.

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::error::{KnitError, Result};
use crate::vault::share::{has_syncable_content, read_vault_share};
use crate::watcher::WriteGuard;

use super::managed::{extract_managed_block, hash_normalized, replace_managed_block};
use super::templates::{build_harness_specs, HarnessFileSpec};
use super::templates_specs::is_unmodified_legacy_v1;
use super::{
    HarnessFileStrategy, HarnessManifest, HarnessSyncAction, HarnessSyncMode, HarnessSyncReport,
    HarnessTrackedFile, HARNESS_BACKUP_DIR_REL, HARNESS_MANIFEST_REL, HARNESS_SCHEMA_VERSION,
    KNIT_APP_VERSION,
};

pub(super) fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Empreinte BLAKE3 canonique des templates courants de cette version de Knit.
pub fn current_harness_fingerprint() -> String {
    let mut buf = String::new();
    for spec in build_harness_specs("__VAULT__") {
        buf.push_str(spec.rel_path);
        buf.push('|');
        buf.push_str(match spec.strategy {
            HarnessFileStrategy::ManagedBlock => "block",
            HarnessFileStrategy::ManagedFile => "file",
            HarnessFileStrategy::SeedOnce => "seed",
        });
        buf.push('|');
        buf.push_str(&hash_normalized(&spec.full_content));
        buf.push('\n');
    }
    hash_normalized(&buf)
}

pub(super) fn load_manifest(vault_root: &Path) -> Option<HarnessManifest> {
    let path = vault_root.join(HARNESS_MANIFEST_REL);
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

pub(super) fn save_manifest(vault_root: &Path, manifest: &HarnessManifest) -> Result<()> {
    let path = vault_root.join(HARNESS_MANIFEST_REL);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(KnitError::from)?;
    }
    let json = serde_json::to_string_pretty(manifest)
        .map_err(|e| KnitError::Vault(format!("Sérialisation manifeste harnais: {e}")))?;
    fs::write(path, format!("{json}\n")).map_err(KnitError::from)
}

fn write_rel_guarded(
    root: &Path,
    rel: &str,
    content: &str,
    guard: Option<&WriteGuard>,
) -> Result<()> {
    let path = root.join(rel);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(KnitError::from)?;
    }
    if let Some(g) = guard {
        g.begin_write(&path, content.as_bytes());
        if let Err(e) = fs::write(&path, content) {
            g.abort_write(&path);
            return Err(KnitError::from(e));
        }
        g.end_write(&path);
        Ok(())
    } else {
        fs::write(&path, content).map_err(KnitError::from)
    }
}

fn backup_existing_file(root: &Path, rel: &str, ts_ms: u64) -> Result<Option<String>> {
    let src = root.join(rel);
    if !src.exists() {
        return Ok(None);
    }
    let backup_rel = format!("{HARNESS_BACKUP_DIR_REL}/{ts_ms}/{rel}");
    let dst = root.join(&backup_rel);
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent).map_err(KnitError::from)?;
    }
    fs::copy(&src, &dst).map_err(KnitError::from)?;
    Ok(Some(backup_rel))
}

pub(super) fn resolve_vault_name(vault_root: &Path) -> String {
    if let Ok(share) = read_vault_share(vault_root) {
        if !share.nom.trim().is_empty() {
            return share.nom;
        }
    }
    vault_root
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .filter(|n| !n.trim().is_empty())
        .unwrap_or_else(|| "Mon Coffre".to_string())
}

fn is_non_vault_or_join_shell(vault_root: &Path) -> bool {
    if !vault_root.join(".knitshare").exists() {
        return true;
    }
    match read_vault_share(vault_root) {
        Ok(share) => share.id.is_none() && !has_syncable_content(vault_root),
        Err(_) => true,
    }
}

fn empty_report(action: HarnessSyncAction) -> HarnessSyncReport {
    HarnessSyncReport {
        action,
        knit_version: KNIT_APP_VERSION.to_string(),
        created: Vec::new(),
        updated: Vec::new(),
        preserved_custom: Vec::new(),
        skipped_deleted: Vec::new(),
        backups: Vec::new(),
    }
}

/// Marque explicitement l'opt-out utilisateur lors d'une création avec `install_ai_kit = false`.
pub fn mark_harness_disabled(vault_root: &Path) -> Result<()> {
    let ts = now_ms();
    let manifest = HarnessManifest {
        schema_version: HARNESS_SCHEMA_VERSION,
        knit_version: KNIT_APP_VERSION.to_string(),
        harness_fingerprint: current_harness_fingerprint(),
        disabled: true,
        auto_update: false,
        installed_at_ms: ts,
        updated_at_ms: ts,
        files: BTreeMap::new(),
    };
    save_manifest(vault_root, &manifest)
}

/// Vérifie et installe/met à jour le harnais automatiquement à l'ouverture d'un coffre.
pub fn ensure_vault_harness(
    vault_root: &Path,
    guard: Option<&WriteGuard>,
) -> Result<HarnessSyncReport> {
    if is_non_vault_or_join_shell(vault_root) {
        return Ok(empty_report(HarnessSyncAction::SkippedJoinShell));
    }
    if let Some(m) = load_manifest(vault_root) {
        if m.disabled {
            return Ok(empty_report(HarnessSyncAction::Disabled));
        }
        if !m.auto_update {
            return Ok(empty_report(HarnessSyncAction::UpToDate));
        }
        if m.schema_version == HARNESS_SCHEMA_VERSION
            && m.knit_version == KNIT_APP_VERSION
            && m.harness_fingerprint == current_harness_fingerprint()
        {
            return Ok(empty_report(HarnessSyncAction::UpToDate));
        }
    }
    sync_vault_harness(vault_root, HarnessSyncMode::Auto, guard)
}

/// Synchronise le harnais selon le mode demandé.
pub fn sync_vault_harness(
    vault_root: &Path,
    mode: HarnessSyncMode,
    guard: Option<&WriteGuard>,
) -> Result<HarnessSyncReport> {
    if mode == HarnessSyncMode::Auto && is_non_vault_or_join_shell(vault_root) {
        return Ok(empty_report(HarnessSyncAction::SkippedJoinShell));
    }
    let manifest_opt = load_manifest(vault_root);
    let had_manifest = manifest_opt.is_some();
    if mode == HarnessSyncMode::Auto && manifest_opt.as_ref().is_some_and(|m| m.disabled) {
        return Ok(empty_report(HarnessSyncAction::Disabled));
    }

    let vault_name = resolve_vault_name(vault_root);
    let specs = build_harness_specs(&vault_name);
    let ts = now_ms();
    let mut report = empty_report(HarnessSyncAction::UpToDate);
    let mut next_files: BTreeMap<String, HarnessTrackedFile> = BTreeMap::new();

    for spec in &specs {
        let rel = spec.rel_path.to_string();
        let disk_path = vault_root.join(spec.rel_path);
        let prev = manifest_opt.as_ref().and_then(|m| m.files.get(spec.rel_path));

        if !disk_path.exists() {
            if mode == HarnessSyncMode::Auto && had_manifest && prev.is_some() {
                report.skipped_deleted.push(rel.clone());
                if let Some(p) = prev {
                    next_files.insert(rel, p.clone());
                }
                continue;
            }
            write_rel_guarded(vault_root, spec.rel_path, &spec.full_content, guard)?;
            report.created.push(rel.clone());
            next_files.insert(rel, tracked_with_content(spec, &spec.full_content));
            continue;
        }

        let disk = fs::read_to_string(&disk_path).map_err(KnitError::from)?;
        match spec.strategy {
            HarnessFileStrategy::SeedOnce => {
                next_files.insert(
                    rel,
                    HarnessTrackedFile {
                        strategy: HarnessFileStrategy::SeedOnce,
                        managed_hash: None,
                        full_hash: hash_normalized(&disk),
                    },
                );
            }
            HarnessFileStrategy::ManagedFile => {
                let disk_h = hash_normalized(&disk);
                let target_h = hash_normalized(&spec.full_content);
                if disk_h == target_h {
                    next_files.insert(rel, tracked_with_content(spec, &spec.full_content));
                } else if mode == HarnessSyncMode::ForceResetAll
                    || prev.is_some_and(|t| t.full_hash == disk_h)
                    || (!had_manifest && is_unmodified_legacy_v1(spec.rel_path, &vault_name, &disk))
                {
                    if mode == HarnessSyncMode::ForceResetAll {
                        if let Some(b) = backup_existing_file(vault_root, spec.rel_path, ts)? {
                            report.backups.push(b);
                        }
                    }
                    write_rel_guarded(vault_root, spec.rel_path, &spec.full_content, guard)?;
                    report.updated.push(rel.clone());
                    next_files.insert(rel, tracked_with_content(spec, &spec.full_content));
                } else {
                    report.preserved_custom.push(rel.clone());
                    next_files.insert(rel, preserved_tracked(spec, prev));
                }
            }
            HarnessFileStrategy::ManagedBlock => {
                let target_mh = hash_normalized(&spec.managed_body);
                let (id, style) = (spec.marker_id.unwrap(), spec.marker_style.unwrap());
                if let Some(span) = extract_managed_block(&disk, id, style) {
                    let disk_mh = hash_normalized(&span.body);
                    if disk_mh == target_mh {
                        next_files.insert(rel, tracked_with_content(spec, &disk));
                    } else if mode == HarnessSyncMode::ForceResetAll
                        || prev.and_then(|t| t.managed_hash.as_ref()) == Some(&disk_mh)
                    {
                        if mode == HarnessSyncMode::ForceResetAll {
                            if let Some(b) = backup_existing_file(vault_root, spec.rel_path, ts)? {
                                report.backups.push(b);
                            }
                        }
                        let new_doc =
                            replace_managed_block(&disk, id, style, &spec.managed_body)
                                .unwrap_or_else(|| spec.full_content.clone());
                        write_rel_guarded(vault_root, spec.rel_path, &new_doc, guard)?;
                        report.updated.push(rel.clone());
                        next_files.insert(rel, tracked_with_content(spec, &new_doc));
                    } else {
                        report.preserved_custom.push(rel.clone());
                        next_files.insert(rel, preserved_tracked(spec, prev));
                    }
                } else if mode == HarnessSyncMode::ForceResetAll
                    || (!had_manifest && is_unmodified_legacy_v1(spec.rel_path, &vault_name, &disk))
                {
                    if mode == HarnessSyncMode::ForceResetAll {
                        if let Some(b) = backup_existing_file(vault_root, spec.rel_path, ts)? {
                            report.backups.push(b);
                        }
                    }
                    write_rel_guarded(vault_root, spec.rel_path, &spec.full_content, guard)?;
                    report.updated.push(rel.clone());
                    next_files.insert(rel, tracked_with_content(spec, &spec.full_content));
                } else {
                    report.preserved_custom.push(rel.clone());
                    next_files.insert(rel, preserved_tracked(spec, prev));
                }
            }
        }
    }

    let installed_at_ms = manifest_opt.as_ref().map(|m| m.installed_at_ms).unwrap_or(ts);
    let auto_update = manifest_opt
        .as_ref()
        .map(|m| if m.disabled { true } else { m.auto_update })
        .unwrap_or(true);
    let was_installed = manifest_opt.as_ref().is_some_and(|m| !m.disabled);

    save_manifest(
        vault_root,
        &HarnessManifest {
            schema_version: HARNESS_SCHEMA_VERSION,
            knit_version: KNIT_APP_VERSION.to_string(),
            harness_fingerprint: current_harness_fingerprint(),
            disabled: false,
            auto_update,
            installed_at_ms,
            updated_at_ms: ts,
            files: next_files,
        },
    )?;

    report.action = if !was_installed {
        HarnessSyncAction::Installed
    } else if !report.created.is_empty() || !report.updated.is_empty() {
        HarnessSyncAction::Updated
    } else {
        HarnessSyncAction::UpToDate
    };
    Ok(report)
}

fn tracked_with_content(spec: &HarnessFileSpec, content: &str) -> HarnessTrackedFile {
    let managed_hash = if spec.strategy == HarnessFileStrategy::ManagedBlock {
        Some(hash_normalized(&spec.managed_body))
    } else {
        None
    };
    HarnessTrackedFile {
        strategy: spec.strategy,
        managed_hash,
        full_hash: hash_normalized(content),
    }
}

fn preserved_tracked(spec: &HarnessFileSpec, prev: Option<&HarnessTrackedFile>) -> HarnessTrackedFile {
    if let Some(p) = prev {
        return p.clone();
    }
    tracked_with_content(spec, &spec.full_content)
}

/// Réinitialise un unique fichier du harnais (liste blanche stricte + sauvegarde préalable).
pub fn reset_harness_file(
    vault_root: &Path,
    rel_path: &str,
    guard: Option<&WriteGuard>,
) -> Result<HarnessSyncReport> {
    let vault_name = resolve_vault_name(vault_root);
    let specs = build_harness_specs(&vault_name);
    let Some(spec) = specs.into_iter().find(|s| s.rel_path == rel_path) else {
        return Err(KnitError::Vault(format!(
            "Fichier de harnais inconnu ou non autorisé : {rel_path}"
        )));
    };
    if spec.strategy == HarnessFileStrategy::SeedOnce {
        return Err(KnitError::Vault(
            "Ce fichier personnel ne peut pas être réinitialisé par Knit".into(),
        ));
    }

    let ts = now_ms();
    let mut report = empty_report(HarnessSyncAction::Updated);
    let disk_path = vault_root.join(spec.rel_path);
    let existed = disk_path.exists();

    let next_content = if existed {
        if let Some(b) = backup_existing_file(vault_root, spec.rel_path, ts)? {
            report.backups.push(b);
        }
        if spec.strategy == HarnessFileStrategy::ManagedBlock {
            let disk = fs::read_to_string(&disk_path).map_err(KnitError::from)?;
            let (id, style) = (spec.marker_id.unwrap(), spec.marker_style.unwrap());
            replace_managed_block(&disk, id, style, &spec.managed_body)
                .unwrap_or_else(|| spec.full_content.clone())
        } else {
            spec.full_content.clone()
        }
    } else {
        spec.full_content.clone()
    };

    write_rel_guarded(vault_root, spec.rel_path, &next_content, guard)?;
    if existed {
        report.updated.push(rel_path.to_string());
    } else {
        report.created.push(rel_path.to_string());
    }

    let mut manifest = load_manifest(vault_root).unwrap_or(HarnessManifest {
        schema_version: HARNESS_SCHEMA_VERSION,
        knit_version: KNIT_APP_VERSION.to_string(),
        harness_fingerprint: current_harness_fingerprint(),
        disabled: false,
        auto_update: true,
        installed_at_ms: ts,
        updated_at_ms: ts,
        files: BTreeMap::new(),
    });
    manifest.disabled = false;
    manifest.updated_at_ms = ts;
    manifest
        .files
        .insert(rel_path.to_string(), tracked_with_content(&spec, &next_content));
    save_manifest(vault_root, &manifest)?;
    Ok(report)
}
