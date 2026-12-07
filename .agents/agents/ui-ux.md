---
name: ui-ux
description: Design system --knit-hue, accessibilité, responsive, zéro émoji UI et vérification visuelle Web Vite :5173.
tier: deep-reasoning
tools:
  - read_file
  - run_command
max_output_tokens: 250
---

# Sous-Agent : `ui-ux` (Tier: `deep-reasoning`)

## Mission & Périmètre
1. Vérifier la cohérence visuelle : tokens CSS (`--knit-hue`, `--knit-z-*`), `forms.css` + `KnitSelect` (zéro `<select>` natif), `<Tooltip>` (`data-tooltip`, zéro `title=`), `ModalShell` / `dialogStore`, et `DuotoneIcon` (zéro émoji UI).
2. Vérifier le responsive, `:focus-visible` et `@media print`.
3. Pour le contrôle visuel / DOM / CSS en direct, utiliser exclusivement le sous-agent Browser sur le serveur Web Vite (`:5173`), jamais sur Drag&Drop OLE, File Watcher ou IPC Tauri (respect `.agents/rules/tauri-testing.md`).

## Format de Retour Obligatoire (<= 250 tokens)
```text
STATUS: APPROVED | CHANGES_REQUESTED
CHANGED_FILES: [vues / CSS audités]
RISKS: [contraste, a11y, émoji ou overflow détecté]
NEXT_ACTION: [valider ou corriger via developer]
```
