//! Inspection lecture seule et préférences d'auto-mise à jour du harnais.

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use crate::error::Result;

use super::managed::{extract_managed_block, hash_normalized};
use super::sync::{current_harness_fingerprint, load_manifest, now_ms, resolve_vault_name, save_manifest};
use super::templates::{build_harness_specs, HarnessFileSpec};
use super::templates_specs::is_unmodified_legacy_v1;
use super::{
    HarnessFileStatus, HarnessFileStatusKind, HarnessFileStrategy, HarnessManifest,
    HarnessStatusReport, HARNESS_SCHEMA_VERSION, KNIT_APP_VERSION,
};

fn inspect_file_status(
    vault_root: &Path,
    vault_name: &str,
    spec: &HarnessFileSpec,
    manifest: Option<&HarnessManifest>,
) -> HarnessFileStatus {
    let path = vault_root.join(spec.rel_path);
    let exists = path.exists();
    let tracked = manifest.and_then(|m| m.files.get(spec.rel_path));
    let mut resettable = false;

    let status = if !exists {
        HarnessFileStatusKind::Missing
    } else if let Ok(disk) = fs::read_to_string(&path) {
        match spec.strategy {
            HarnessFileStrategy::SeedOnce => HarnessFileStatusKind::Seeded,
            HarnessFileStrategy::ManagedFile => {
                let disk_h = hash_normalized(&disk);
                let target_h = hash_normalized(&spec.full_content);
                if disk_h == target_h {
                    HarnessFileStatusKind::UpToDate
                } else if tracked.is_some_and(|t| t.full_hash == disk_h)
                    || (manifest.is_none()
                        && is_unmodified_legacy_v1(spec.rel_path, vault_name, &disk))
                {
                    resettable = true;
                    HarnessFileStatusKind::UpdateAvailable
                } else {
                    resettable = true;
                    HarnessFileStatusKind::Customized
                }
            }
            HarnessFileStrategy::ManagedBlock => {
                let target_mh = hash_normalized(&spec.managed_body);
                if let (Some(id), Some(style)) = (spec.marker_id, spec.marker_style) {
                    if let Some(span) = extract_managed_block(&disk, id, style) {
                        let disk_mh = hash_normalized(&span.body);
                        if disk_mh == target_mh {
                            HarnessFileStatusKind::UpToDate
                        } else if tracked.and_then(|t| t.managed_hash.as_ref()) == Some(&disk_mh) {
                            resettable = true;
                            HarnessFileStatusKind::UpdateAvailable
                        } else {
                            resettable = true;
                            HarnessFileStatusKind::Customized
                        }
                    } else if manifest.is_none()
                        && is_unmodified_legacy_v1(spec.rel_path, vault_name, &disk)
                    {
                        resettable = true;
                        HarnessFileStatusKind::UpdateAvailable
                    } else {
                        resettable = true;
                        HarnessFileStatusKind::Customized
                    }
                } else {
                    HarnessFileStatusKind::Customized
                }
            }
        }
    } else {
        HarnessFileStatusKind::Missing
    };

    HarnessFileStatus {
        rel_path: spec.rel_path.to_string(),
        label: spec.label.to_string(),
        description: spec.description.to_string(),
        strategy: spec.strategy,
        status,
        exists,
        editable: exists,
        resettable,
    }
}

/// Inspecte le harnais du coffre en lecture seule.
pub fn inspect_vault_harness(vault_root: &Path) -> Result<HarnessStatusReport> {
    let manifest = load_manifest(vault_root);
    let vault_name = resolve_vault_name(vault_root);
    let specs = build_harness_specs(&vault_name);
    let files: Vec<HarnessFileStatus> = specs
        .iter()
        .map(|s| inspect_file_status(vault_root, &vault_name, s, manifest.as_ref()))
        .collect();

    let fp_now = current_harness_fingerprint();
    let update_available = match &manifest {
        None => true,
        Some(m) => {
            !m.disabled
                && (m.schema_version != HARNESS_SCHEMA_VERSION
                    || m.knit_version != KNIT_APP_VERSION
                    || m.harness_fingerprint != fp_now
                    || files
                        .iter()
                        .any(|f| f.status == HarnessFileStatusKind::UpdateAvailable))
        }
    };

    Ok(HarnessStatusReport {
        installed: manifest.as_ref().is_some_and(|m| !m.disabled),
        disabled: manifest.as_ref().is_some_and(|m| m.disabled),
        auto_update: manifest.as_ref().map(|m| m.auto_update).unwrap_or(true),
        schema_version: manifest
            .as_ref()
            .map(|m| m.schema_version)
            .unwrap_or(HARNESS_SCHEMA_VERSION),
        installed_knit_version: manifest.as_ref().map(|m| m.knit_version.clone()),
        target_knit_version: KNIT_APP_VERSION.to_string(),
        update_available,
        updated_at_ms: manifest.as_ref().map(|m| m.updated_at_ms),
        files,
    })
}

/// Active ou désactive la mise à jour automatique du harnais à l'ouverture du coffre.
pub fn set_harness_auto_update(vault_root: &Path, enabled: bool) -> Result<HarnessStatusReport> {
    let ts = now_ms();
    let mut manifest = load_manifest(vault_root).unwrap_or(HarnessManifest {
        schema_version: HARNESS_SCHEMA_VERSION,
        knit_version: KNIT_APP_VERSION.to_string(),
        harness_fingerprint: current_harness_fingerprint(),
        disabled: false,
        auto_update: enabled,
        installed_at_ms: ts,
        updated_at_ms: ts,
        files: BTreeMap::new(),
    });
    manifest.auto_update = enabled;
    manifest.updated_at_ms = ts;
    save_manifest(vault_root, &manifest)?;
    inspect_vault_harness(vault_root)
}
