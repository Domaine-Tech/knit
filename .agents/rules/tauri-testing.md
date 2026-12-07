---
trigger: model_decision
description: Charger avant tout test d'interface, utilisation du sous-agent Browser, ou validation de Drag-and-Drop, File Watcher et IPC Tauri.
---

# Directives de Test : Desktop Tauri vs Navigateur Web

## 1. Interdiction Stricte du Browser sur les Flux Natifs Desktop
Ne **jamais** utiliser de sous-agent Browser (CDP/Puppeteer) pour tester ou valider :
- Drag & Drop OLE / WebView2 (cartes/colonnes Kanban, réordonnancement d'onglets).
- Écritures disque (`write_vault_file`) et File Watcher Rust (`notify` / `WriteGuard`).
- Commandes et permissions IPC Tauri (`invoke`), tray, updater, fenêtres et raccourcis OS.

*Raison* : sur `localhost:5173`, `window.__TAURI_INTERNALS__` est absent (`isTauriEnvironment() === false`, mode mémoire pure) et les événements souris CDP ne reproduisent pas les boucles OLE `DoDragDrop` de WebView2.

## 2. Usage Autorisé & Protocole de Validation
- **Sous-agent Browser (`ui-ux`)** : autorisé **uniquement** pour inspecter le rendu visuel DOM/CSS, l'accessibilité et l'absence d'erreurs console du mode démo Web Vite (`demo_vault` sur `:5173`).
- **Validation obligatoire du code natif** : diagnostic à la source -> `npm run check:ai` (`lint:ai` + `typecheck:ai` + `test:ai`) -> vérification utilisateur dans le binaire natif (`.\dev.ps1`).
