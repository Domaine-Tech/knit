use crate::commands::{ipc, run_blocking, AppState};
use base64::Engine;
use knit_core::markdown::LinkRefactorReport;
use knit_core::vault::{
    self, FileNode, HarnessStatusReport, HarnessSyncMode, HarnessSyncReport, InitVaultOptions,
    InitVaultResult, TrashMode, TrashRecord, VaultLocalConfig,
};
use std::path::{Path, PathBuf};
use tauri_plugin_dialog::DialogExt;

#[tauri::command]
pub async fn get_vault_tree(vault_path: String) -> Result<Vec<FileNode>, String> {
    run_blocking(move || ipc(vault::read_vault_tree(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn read_vault_file(vault_path: String, rel_path: String) -> Result<String, String> {
    run_blocking(move || ipc(vault::read_file_content(Path::new(&vault_path), &rel_path))).await
}

#[tauri::command]
pub async fn write_vault_file(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
    content: String,
) -> Result<(), String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::write_file_content_with_guard(
            Path::new(&vault_path),
            &rel_path,
            &content,
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn create_vault_file(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
    content: Option<String>,
) -> Result<(), String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::create_file_with_guard(
            Path::new(&vault_path),
            &rel_path,
            content.as_deref(),
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn create_vault_dir(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
) -> Result<(), String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::create_dir_with_guard(
            Path::new(&vault_path),
            &rel_path,
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn delete_vault_path(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
) -> Result<(), String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::delete_path_with_guard(
            Path::new(&vault_path),
            &rel_path,
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn trash_vault_path(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
) -> Result<vault::TrashRecord, String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::trash_path_with_guard(
            Path::new(&vault_path),
            &rel_path,
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn restore_vault_path(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    trash_id: String,
) -> Result<String, String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::restore_trash_path_with_guard(
            Path::new(&vault_path),
            &trash_id,
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn recover_vault_trash(vault_path: String) -> Result<Vec<String>, String> {
    run_blocking(move || ipc(vault::recover_orphaned_trash(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn pick_vault_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let folder = tokio::task::spawn_blocking(move || app.dialog().file().blocking_pick_folder())
        .await
        .map_err(|e| e.to_string())?;
    match folder {
        Some(path) => Ok(Some(path.to_string())),
        None => Ok(None),
    }
}

#[tauri::command]
pub async fn is_vault_initialized(vault_path: String) -> Result<bool, String> {
    run_blocking(move || Ok(vault::is_vault_initialized(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn init_vault(
    vault_path: String,
    options: InitVaultOptions,
) -> Result<InitVaultResult, String> {
    run_blocking(move || ipc(vault::init_vault(Path::new(&vault_path), &options))).await
}

#[tauri::command]
pub async fn prepare_join_vault(
    vault_path: String,
    vault_name: String,
) -> Result<InitVaultResult, String> {
    run_blocking(move || ipc(vault::prepare_join_vault(Path::new(&vault_path), &vault_name))).await
}

#[tauri::command]
pub async fn get_vault_share(vault_path: String) -> Result<knit_core::vault::share::VaultShare, String> {
    run_blocking(move || ipc(knit_core::vault::share::read_vault_share(Path::new(&vault_path))))
        .await
}

#[tauri::command]
pub async fn inspect_join_folder(
    vault_path: String,
) -> Result<knit_core::vault::share::JoinFolderReport, String> {
    run_blocking(move || {
        Ok(knit_core::vault::share::inspect_join_folder(Path::new(
            &vault_path,
        )))
    })
    .await
}

#[tauri::command]
pub async fn get_vault_config(vault_path: String) -> Result<VaultLocalConfig, String> {
    run_blocking(move || Ok(vault::load_vault_config(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn save_vault_config(
    vault_path: String,
    config: VaultLocalConfig,
) -> Result<(), String> {
    run_blocking(move || ipc(vault::save_vault_config(Path::new(&vault_path), &config))).await
}

#[tauri::command]
pub async fn list_vault_trash(vault_path: String) -> Result<Vec<TrashRecord>, String> {
    run_blocking(move || ipc(vault::list_trash_records(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn purge_vault_trash_item(
    vault_path: String,
    trash_id: String,
) -> Result<(), String> {
    run_blocking(move || ipc(vault::purge_trash_item(Path::new(&vault_path), &trash_id))).await
}

#[tauri::command]
pub async fn purge_all_vault_trash(vault_path: String) -> Result<usize, String> {
    run_blocking(move || ipc(vault::purge_all_trash(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn read_trash_preview(
    vault_path: String,
    trash_id: String,
) -> Result<Option<String>, String> {
    run_blocking(move || ipc(vault::read_trash_preview(Path::new(&vault_path), &trash_id))).await
}

/// Commit vers OS uniquement si le mode corbeille est `os`.
#[tauri::command]
pub async fn commit_vault_trash_respecting_mode(
    vault_path: String,
    trash_id: String,
) -> Result<(), String> {
    run_blocking(move || {
        let path = Path::new(&vault_path);
        let cfg = vault::load_vault_config(path);
        if cfg.trash_mode == TrashMode::Knit {
            return Ok(());
        }
        ipc(vault::commit_trash_to_os(path, &trash_id))
    })
    .await
}

#[tauri::command]
pub async fn reveal_in_explorer(vault_path: String, rel_path: String) -> Result<(), String> {
    let target: PathBuf = run_blocking(move || {
        let path = Path::new(&vault_path);
        if rel_path.is_empty() {
            Ok(path.to_path_buf())
        } else {
            ipc(vault::resolve_safe_path(path, &rel_path))
        }
    })
    .await?;

    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        if target.is_dir() {
            Command::new("explorer")
                .arg(&target)
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            Command::new("explorer")
                .arg(format!("/select,{}", target.display()))
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }

    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        if target.is_dir() {
            Command::new("open")
                .arg(&target)
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            Command::new("open")
                .args(["-R", &target.to_string_lossy()])
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }

    #[cfg(target_os = "linux")]
    {
        use std::process::Command;
        let parent = if target.is_dir() {
            &target
        } else {
            target.parent().unwrap_or(&target)
        };
        Command::new("xdg-open")
            .arg(parent)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn save_vault_asset(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    filename_hint: Option<String>,
    base64_data: String,
) -> Result<String, String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        let raw_b64 = if let Some((_, rest)) = base64_data.split_once(',') {
            rest
        } else {
            &base64_data
        };

        let decoded = base64::engine::general_purpose::STANDARD
            .decode(raw_b64.trim())
            .map_err(|e| format!("Erreur décodage base64 image : {}", e))?;

        ipc(vault::assets::save_asset(
            Path::new(&vault_path),
            filename_hint.as_deref(),
            &decoded,
            Some(&guard),
        ))
    })
    .await
}

#[tauri::command]
pub async fn rename_vault_file(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    old_rel_path: String,
    new_rel_path: String,
) -> Result<LinkRefactorReport, String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::rename_file_and_refactor(
            Path::new(&vault_path),
            &old_rel_path,
            &new_rel_path,
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn ensure_vault_harness(
    state: tauri::State<'_, AppState>,
    vault_path: String,
) -> Result<HarnessSyncReport, String> {
    let guard = state.guard.clone();
    run_blocking(move || ipc(vault::ensure_vault_harness(Path::new(&vault_path), Some(&guard))))
        .await
}

#[tauri::command]
pub async fn inspect_vault_harness(vault_path: String) -> Result<HarnessStatusReport, String> {
    run_blocking(move || ipc(vault::inspect_vault_harness(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn sync_vault_harness(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    mode: HarnessSyncMode,
) -> Result<HarnessSyncReport, String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::sync_vault_harness(
            Path::new(&vault_path),
            mode,
            Some(&guard),
        ))
    })
    .await
}

#[tauri::command]
pub async fn reset_vault_harness_file(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
) -> Result<HarnessSyncReport, String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(vault::reset_harness_file(
            Path::new(&vault_path),
            &rel_path,
            Some(&guard),
        ))
    })
    .await
}

#[tauri::command]
pub async fn set_vault_harness_auto_update(
    vault_path: String,
    enabled: bool,
) -> Result<HarnessStatusReport, String> {
    run_blocking(move || ipc(vault::set_harness_auto_update(Path::new(&vault_path), enabled))).await
}
