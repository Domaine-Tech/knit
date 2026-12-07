mod vault;
mod watcher;
mod network;
mod markdown;
mod system;

pub use vault::*;
pub use watcher::*;
pub use network::*;
pub use markdown::*;
pub use system::*;

use knit_core::error::{KnitError, Result as KnitResult};
use knit_core::network::KnitNetworkNode;
use knit_core::watcher::{VaultWatcher, WriteGuard};
use std::sync::{Arc, Mutex};
use tauri::menu::MenuItem;
use tauri::Wry;

/// Convertit un Result knit-core en erreur IPC String (contrat frontend inchangé).
pub fn ipc<T>(result: KnitResult<T>) -> Result<T, String> {
    result.map_err(|e: KnitError| e.to_string())
}

/// Exécute une opération I/O bloquante sur le pool Tokio dédié pour ne pas bloquer le réseau P2P.
pub async fn run_blocking<T, F>(f: F) -> Result<T, String>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, String> + Send + 'static,
{
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| format!("Erreur tâche bloquante : {e}"))?
}

pub struct AppState {
    pub guard: WriteGuard,
    pub watcher: Arc<Mutex<Option<VaultWatcher>>>,
    pub network_node: Arc<tokio::sync::RwLock<Option<Arc<KnitNetworkNode>>>>,
    /// Entrée tray « Redémarrer pour appliquer » (activée seulement si update ready).
    pub tray_relaunch_item: Mutex<Option<MenuItem<Wry>>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            guard: WriteGuard::new(),
            watcher: Arc::new(Mutex::new(None)),
            network_node: Arc::new(tokio::sync::RwLock::new(None)),
            tray_relaunch_item: Mutex::new(None),
        }
    }
}
