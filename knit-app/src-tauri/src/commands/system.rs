use tauri::{AppHandle, Manager};

use super::AppState;

/// Met à jour le tooltip (et le titre) de l'icône tray selon l'état réseau.
/// `status` : `offline` | `ready` | `lan` | `connected`
#[tauri::command]
pub async fn set_tray_network_status(app: AppHandle, status: String) -> Result<(), String> {
    let tooltip = match status.as_str() {
        "connected" => "Knit — connecté",
        "lan" => "Knit — réseau local strict",
        "ready" => "Knit — prêt (P2P actif)",
        _ => "Knit — hors-ligne",
    };

    if let Some(tray) = app.tray_by_id("main") {
        tray.set_tooltip(Some(tooltip))
            .map_err(|e| format!("tray tooltip: {e}"))?;
        #[cfg(target_os = "windows")]
        {
            let _ = tray.set_title(Some(match status.as_str() {
                "connected" => "●",
                "lan" | "ready" => "◐",
                _ => "○",
            }));
        }
    }

    // Focus window helper for frontend-triggered show (unused payload)
    let _ = app.get_webview_window("main");
    Ok(())
}

/// Active ou désactive l'entrée tray « Redémarrer pour appliquer ».
#[tauri::command]
pub async fn set_tray_relaunch_enabled(app: AppHandle, enabled: bool) -> Result<(), String> {
    let state = app.state::<AppState>();
    let guard = state
        .tray_relaunch_item
        .lock()
        .map_err(|e| format!("tray relaunch lock: {e}"))?;
    if let Some(item) = guard.as_ref() {
        item.set_enabled(enabled)
            .map_err(|e| format!("tray relaunch enabled: {e}"))?;
    }
    Ok(())
}
