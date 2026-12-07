---
trigger: glob
globs:
  - "knit-core/**/*.rs"
  - "knit-app/src-tauri/**"
description: Invariants Rust, Tauri v2, WriteGuard anti-boucle XXH3 et réseau P2P Iroh/Yjs.
---

# Règles Backend Rust, Tauri v2 & P2P Iroh

## 1. Triple Garde Anti-Boucle (`WriteGuard`)
- Ne jamais écrire sur disque sans activer `is_writing` dans `WriteGuard`.
- Filtrer tout événement `notify` via hash `xxhash-rust::xxh3` + debounce `100ms` avant injection Yjs.
- Seuls les contenus dont le hash diffère de la dernière écriture Knit sont traités comme éditions externes.

## 2. Cloisonnement Local vs Synchronisé
- `.knit/` est **strictement local** : clés Ed25519 (`.knit/identity/`), snapshots CRDT (`.knit/snapshots/`), corbeille (`.knit/trash/`). Ne jamais propager `.knit/` en P2P.
- `.knitshare` est **synchronisé** : configuration YAML lisible humainement.
- Médias `assets/` : hachage BLAKE3 et transfert via **Iroh Blobs** uniquement (jamais dans l'OpLog texte Yjs).

## 3. Concurrence, Erreurs & Contrats IPC
- Gestion d'erreurs explicite `Result<T, KnitError>` ; zéro `unwrap()` ou `expect()` non justifié en production ; `cargo clippy --workspace` sans warning.
- Interdiction de `std::sync::Mutex` bloquant dans les contextes async Tokio : utiliser `tokio::sync::RwLock` ou canaux `mpsc`.
- Aligner tout payload IPC (`#[tauri::command]`, `DocSnapshot`, événements) sur les interfaces centralisées dans `knit-app/src/types/`.
- Capacités Tauri (`knit-app/src-tauri/capabilities/`) : principe du moindre privilège strict.
