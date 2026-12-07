use notify::event::ModifyKind;
use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::mpsc as std_mpsc;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::sync::mpsc::{unbounded_channel, UnboundedReceiver, UnboundedSender};

use crate::error::{KnitError, Result};
use crate::vault::tree::{is_watcher_relevant_file, normalize_rel_path};
use crate::vault::walk::is_watcher_ignored_name;
use crate::watcher::guard::WriteGuard;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "type", content = "payload")]
pub enum VaultWatchEvent {
    FileChanged { path: String, content: String },
    FileDeleted { path: String },
    TreeChanged,
}

pub struct VaultWatcher {
    _watcher: RecommendedWatcher,
    _guard: WriteGuard,
    vault_root: PathBuf,
    _mod_tx: std_mpsc::Sender<(PathBuf, String)>,
}

impl VaultWatcher {
    pub fn new<F>(
        vault_root: &Path,
        guard: WriteGuard,
        on_event: F,
    ) -> Result<(Self, UnboundedReceiver<VaultWatchEvent>)>
    where
        F: Fn(VaultWatchEvent) + Send + Sync + 'static,
    {
        if !vault_root.exists() || !vault_root.is_dir() {
            return Err(KnitError::VaultNotFound(vault_root.display().to_string()));
        }

        let canonical_root = vault_root
            .canonicalize()
            .map_err(KnitError::Io)?;

        let (tx, rx) = unbounded_channel::<VaultWatchEvent>();
        let root_for_filter = canonical_root.clone();
        let guard_for_thread = guard.clone();
        let on_event_arc = Arc::new(on_event);

        // Trailing-edge debounce (100ms) pour ne jamais perdre la dernière écriture d'une rafale
        let (mod_tx, mod_rx) = std_mpsc::channel::<(PathBuf, String)>();
        let debounce_guard = guard.clone();
        let debounce_tx = tx.clone();
        let debounce_on_event = on_event_arc.clone();

        std::thread::spawn(move || {
            let mut pending: HashMap<PathBuf, (String, Instant)> = HashMap::new();
            let delay = Duration::from_millis(100);

            loop {
                let recv_res = if pending.is_empty() {
                    mod_rx.recv().map(Some).map_err(|_| ())
                } else {
                    match mod_rx.recv_timeout(Duration::from_millis(25)) {
                        Ok(item) => Ok(Some(item)),
                        Err(std_mpsc::RecvTimeoutError::Timeout) => Ok(None),
                        Err(std_mpsc::RecvTimeoutError::Disconnected) => Err(()),
                    }
                };

                match recv_res {
                    Ok(Some((path, rel_path_str))) => {
                        pending.insert(path, (rel_path_str, Instant::now() + delay));
                    }
                    Ok(None) => {}
                    Err(()) => break,
                }

                let now = Instant::now();
                let ready: Vec<PathBuf> = pending
                    .iter()
                    .filter(|(_, (_, deadline))| now >= *deadline)
                    .map(|(p, _)| p.clone())
                    .collect();

                for path in ready {
                    if let Some((rel_path_str, _)) = pending.remove(&path) {
                        if let Ok(bytes) = fs::read(&path) {
                            if debounce_guard.is_external_change(&path, &bytes) {
                                let content = String::from_utf8_lossy(&bytes).to_string();
                                debounce_guard.record_external_hash(&path, &bytes);

                                let ev = VaultWatchEvent::FileChanged {
                                    path: rel_path_str,
                                    content,
                                };
                                let _ = debounce_tx.send(ev.clone());
                                debounce_on_event(ev);
                            }
                        }
                    }
                }
            }
        });

        let last_tree_changed: Arc<Mutex<Instant>> =
            Arc::new(Mutex::new(Instant::now() - Duration::from_secs(10)));
        let mod_tx_cb = mod_tx.clone();

        let mut watcher = RecommendedWatcher::new(
            move |res: std::result::Result<Event, notify::Error>| {
                if let Ok(event) = res {
                    Self::handle_fs_event(
                        event,
                        &root_for_filter,
                        &guard_for_thread,
                        &mod_tx_cb,
                        &last_tree_changed,
                        &tx,
                        &on_event_arc,
                    );
                }
            },
            Config::default().with_poll_interval(Duration::from_millis(100)),
        )
        .map_err(|e| KnitError::Watcher(e.to_string()))?;

        watcher
            .watch(&canonical_root, RecursiveMode::Recursive)
            .map_err(|e| KnitError::Watcher(e.to_string()))?;

        Ok((
            Self {
                _watcher: watcher,
                _guard: guard,
                vault_root: canonical_root,
                _mod_tx: mod_tx,
            },
            rx,
        ))
    }

    pub fn vault_root(&self) -> &Path {
        &self.vault_root
    }

    fn should_ignore_path(path: &Path, vault_root: &Path) -> bool {
        let rel = match path.strip_prefix(vault_root) {
            Ok(p) => p,
            Err(_) => path,
        };

        for comp in rel.components() {
            let s = comp.as_os_str().to_string_lossy();
            if s == ".knitshare" || s == ".knitshare.example" {
                continue;
            }
            // Ignore `.knit` / `.git` / build ; les autres dots rafraîchissent l'arbre
            if s.starts_with(".tmp") || is_watcher_ignored_name(&s) {
                return true;
            }
        }

        false
    }

    fn is_relevant_extension(path: &Path) -> bool {
        is_watcher_relevant_file(path)
    }

    fn handle_fs_event<F>(
        event: Event,
        vault_root: &Path,
        guard: &WriteGuard,
        mod_tx: &std_mpsc::Sender<(PathBuf, String)>,
        last_tree_changed: &Arc<Mutex<Instant>>,
        tx: &UnboundedSender<VaultWatchEvent>,
        on_event: &Arc<F>,
    ) where
        F: Fn(VaultWatchEvent) + Send + Sync + 'static,
    {
        if matches!(event.kind, EventKind::Access(_) | EventKind::Other) {
            return;
        }

        let notify_tree_changed = || {
            let mut last = last_tree_changed
                .lock()
                .unwrap_or_else(std::sync::PoisonError::into_inner);
            if last.elapsed() >= Duration::from_millis(50) {
                *last = Instant::now();
                let ev = VaultWatchEvent::TreeChanged;
                let _ = tx.send(ev.clone());
                on_event(ev);
            }
        };

        for path in event.paths {
            if Self::should_ignore_path(&path, vault_root) {
                continue;
            }

            let rel_path_str = match path.strip_prefix(vault_root) {
                Ok(p) => normalize_rel_path(p),
                Err(_) => normalize_rel_path(&path),
            };

            match event.kind {
                EventKind::Create(_) => {
                    notify_tree_changed();

                    if path.is_file() && Self::is_relevant_extension(&path) {
                        let _ = mod_tx.send((path, rel_path_str));
                    }
                }
                EventKind::Remove(_) => {
                    guard.remove(&path);
                    notify_tree_changed();

                    if Self::is_relevant_extension(&path) {
                        let ev = VaultWatchEvent::FileDeleted {
                            path: rel_path_str.clone(),
                        };
                        let _ = tx.send(ev.clone());
                        on_event(ev);
                    }
                }
                EventKind::Modify(ModifyKind::Name(_)) => {
                    notify_tree_changed();

                    if path.exists() {
                        if path.is_file() && Self::is_relevant_extension(&path) {
                            let _ = mod_tx.send((path, rel_path_str));
                        }
                    } else {
                        guard.remove(&path);
                        if Self::is_relevant_extension(&path) {
                            let ev = VaultWatchEvent::FileDeleted {
                                path: rel_path_str.clone(),
                            };
                            let _ = tx.send(ev.clone());
                            on_event(ev);
                        }
                    }
                }
                EventKind::Modify(_) => {
                    if path.is_dir() {
                        notify_tree_changed();
                        continue;
                    }

                    if !Self::is_relevant_extension(&path) {
                        continue;
                    }

                    let _ = mod_tx.send((path, rel_path_str));
                }
                EventKind::Any => {
                    if !path.exists() {
                        guard.remove(&path);
                        notify_tree_changed();
                        if Self::is_relevant_extension(&path) {
                            let ev = VaultWatchEvent::FileDeleted {
                                path: rel_path_str.clone(),
                            };
                            let _ = tx.send(ev.clone());
                            on_event(ev);
                        }
                    } else if path.is_dir() {
                        notify_tree_changed();
                    } else if Self::is_relevant_extension(&path) {
                        notify_tree_changed();
                        let _ = mod_tx.send((path, rel_path_str));
                    }
                }
                EventKind::Access(_) | EventKind::Other => {}
            }
        }
    }
}
