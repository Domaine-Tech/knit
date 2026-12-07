use crate::commands::{ipc, run_blocking, AppState};
use knit_core::markdown::{
    build_and_cache_vault_index as core_build_vault_index,
    find_backlinks_in_vault, get_cached_vault_index as core_get_cached_vault_index,
    index_markdown_file as core_index_markdown_file,
    invalidate_vault_index_cache as core_invalidate_vault_index,
    parse_frontmatter as core_parse_fm, search_vault as core_search_vault,
    update_calendar_event_date as core_update_calendar_date,
    update_frontmatter_field as core_update_fm,
    update_task_status as core_update_task_status, CalendarIndexData, FileSearchResult,
    FrontmatterDoc, IndexedMarkdownSlice, TagInfo, TaskCard, VaultIndexData,
    collect_vault_tasks as core_collect_tasks,
};
use std::path::Path;

#[tauri::command]
pub async fn parse_frontmatter(content: String) -> Result<FrontmatterDoc, String> {
    Ok(core_parse_fm(&content))
}

#[tauri::command]
pub async fn update_frontmatter(
    content: String,
    key: String,
    value: String,
) -> Result<String, String> {
    Ok(core_update_fm(&content, &key, &value))
}

#[tauri::command]
pub async fn get_file_backlinks(
    vault_path: String,
    rel_path: String,
) -> Result<Vec<String>, String> {
    run_blocking(move || ipc(find_backlinks_in_vault(Path::new(&vault_path), &rel_path))).await
}

#[tauri::command]
pub async fn search_vault(vault_path: String, query: String) -> Result<Vec<FileSearchResult>, String> {
    run_blocking(move || ipc(core_search_vault(Path::new(&vault_path), &query))).await
}

#[tauri::command]
pub async fn get_vault_tasks(vault_path: String) -> Result<Vec<TaskCard>, String> {
    run_blocking(move || ipc(core_collect_tasks(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn update_task_status(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
    new_status: String,
) -> Result<(), String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(core_update_task_status(
            Path::new(&vault_path),
            &rel_path,
            &new_status,
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn get_vault_tags(vault_path: String) -> Result<Vec<TagInfo>, String> {
    run_blocking(move || {
        let idx = ipc(core_get_cached_vault_index(Path::new(&vault_path)))?;
        Ok(idx
            .suggest
            .tags
            .into_iter()
            .map(|t| TagInfo {
                tag: t.tag,
                count: t.count,
                files: t.files,
            })
            .collect())
    })
    .await
}

#[tauri::command]
pub async fn get_vault_index(vault_path: String) -> Result<VaultIndexData, String> {
    run_blocking(move || ipc(core_build_vault_index(Path::new(&vault_path)))).await
}

#[tauri::command]
pub async fn invalidate_vault_index() -> Result<u64, String> {
    Ok(core_invalidate_vault_index())
}

#[tauri::command]
pub async fn index_markdown_content(
    rel_path: String,
    content: String,
    mtime: Option<u64>,
) -> Result<IndexedMarkdownSlice, String> {
    Ok(core_index_markdown_file(&rel_path, &content, mtime))
}

#[tauri::command]
pub async fn get_calendar_index(vault_path: String) -> Result<CalendarIndexData, String> {
    run_blocking(move || ipc(core_get_cached_vault_index(Path::new(&vault_path)).map(|idx| idx.calendar)))
        .await
}

#[tauri::command]
pub async fn update_calendar_event_date(
    state: tauri::State<'_, AppState>,
    vault_path: String,
    rel_path: String,
    source_span: String,
    new_date: String,
    new_start: Option<String>,
    new_end: Option<String>,
) -> Result<(), String> {
    let guard = state.guard.clone();
    run_blocking(move || {
        ipc(core_update_calendar_date(
            Path::new(&vault_path),
            &rel_path,
            &source_span,
            &new_date,
            new_start.as_deref(),
            new_end.as_deref(),
            &guard,
        ))
    })
    .await
}

#[tauri::command]
pub async fn open_external_path(path_or_url: String) -> Result<(), String> {
    let raw = path_or_url.trim();
    if raw.is_empty() {
        return Ok(());
    }

    let clean = if let Some(stripped) = raw.strip_prefix("file:///") {
        stripped
    } else if let Some(stripped) = raw.strip_prefix("file://") {
        stripped
    } else {
        raw
    };

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        if clean.starts_with("http://") || clean.starts_with("https://") || clean.starts_with("mailto:") {
            if clean
                .chars()
                .any(|c| matches!(c, '&' | '|' | '^' | '%' | ';' | '"' | '\r' | '\n' | '<' | '>'))
            {
                return Err("URL externe refusée : caractères non autorisés".to_string());
            }
            Command::new("rundll32")
                .args(["url.dll,FileProtocolHandler", clean])
                .creation_flags(CREATE_NO_WINDOW)
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            let p = Path::new(clean);
            Command::new("explorer")
                .arg(p)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }

    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        Command::new("open")
            .arg(clean)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "linux")]
    {
        use std::process::Command;
        Command::new("xdg-open")
            .arg(clean)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}
