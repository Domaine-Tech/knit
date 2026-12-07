//! Moteur de harnais IA moderne, versionné et personnalisable pour coffres Knit.

pub mod inspect;
pub mod managed;
pub mod sync;
pub mod templates;
pub mod templates_specs;

#[cfg(test)]
mod tests;

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const HARNESS_SCHEMA_VERSION: u32 = 2;
pub const KNIT_APP_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const HARNESS_MANIFEST_REL: &str = ".knit/harness.json";
pub const HARNESS_BACKUP_DIR_REL: &str = ".knit/harness-backups";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum HarnessFileStrategy {
    ManagedBlock,
    ManagedFile,
    SeedOnce,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum HarnessFileStatusKind {
    UpToDate,
    UpdateAvailable,
    Customized,
    Missing,
    Seeded,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum HarnessSyncAction {
    Installed,
    Updated,
    UpToDate,
    Disabled,
    SkippedJoinShell,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum HarnessSyncMode {
    Auto,
    InstallOrUpdate,
    ForceResetAll,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HarnessTrackedFile {
    pub strategy: HarnessFileStrategy,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub managed_hash: Option<String>,
    pub full_hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HarnessManifest {
    pub schema_version: u32,
    pub knit_version: String,
    pub harness_fingerprint: String,
    #[serde(default)]
    pub disabled: bool,
    #[serde(default = "default_true")]
    pub auto_update: bool,
    pub installed_at_ms: u64,
    pub updated_at_ms: u64,
    #[serde(default)]
    pub files: BTreeMap<String, HarnessTrackedFile>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HarnessFileStatus {
    pub rel_path: String,
    pub label: String,
    pub description: String,
    pub strategy: HarnessFileStrategy,
    pub status: HarnessFileStatusKind,
    pub exists: bool,
    pub editable: bool,
    pub resettable: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HarnessStatusReport {
    pub installed: bool,
    pub disabled: bool,
    pub auto_update: bool,
    pub schema_version: u32,
    pub installed_knit_version: Option<String>,
    pub target_knit_version: String,
    pub update_available: bool,
    pub updated_at_ms: Option<u64>,
    pub files: Vec<HarnessFileStatus>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HarnessSyncReport {
    pub action: HarnessSyncAction,
    pub knit_version: String,
    pub created: Vec<String>,
    pub updated: Vec<String>,
    pub preserved_custom: Vec<String>,
    pub skipped_deleted: Vec<String>,
    pub backups: Vec<String>,
}

pub use inspect::{inspect_vault_harness, set_harness_auto_update};
pub use sync::{
    current_harness_fingerprint, ensure_vault_harness, mark_harness_disabled, reset_harness_file,
    sync_vault_harness,
};
