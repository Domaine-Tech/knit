---
trigger: glob
globs:
  - "knit-app/src/**/*.{tsx,css}"
description: Design system sobre Knit, collaboration P2P discrète, formulaires forms.css, menus contextuels et événements souris.
---

# Règles UI/UX Collaboratives, Formulaires & Interactions

## 1. Esthétique Sobre & Zéro Émoji (ADR-08)
- **Zéro émoji Unicode** dans les composants, boutons, menus, onglets, badges, toasts ou templates par défaut. Utiliser uniquement `DuotoneIcon` (`strokeWidth >= 40` en viewBox 512 pour netteté à 14px) ou SVG purs.
- Vrais noirs mats (`#141414`, `#1E1E1E`, `#252525`), bordures `1px` (`var(--knit-border)`), transitions `80-150ms`, tokens `--knit-hue` / `--knit-primary`. Zéro dégradé néon ou glassmorphism lourd.

## 2. Présence P2P Non Intrusive
- Palette déterministe de 10 teintes feutrées : `hash(peer_id) % 10` ; violet `#8B5CF6` + icône robot vectorielle réservés aux agents IA.
- Curseurs distants : barre `2px` avec interpolation Lerp `50-100ms`, sélection translucide `18%`, badge d'initiales rétracté en puce `4px` après `3s`.
- Avatars `18px` : max 2 en sidebar + `+N`, max 4 en header + `+N`, popover au survol, saut vers la position du pair au clic.
- Toasts (`bottom: 24px; right: 24px`) : max 4 empilés, déduplication `< 400ms` et debounce réseau.

## 3. Composants Obligatoires (`forms.css`, `KnitSelect`, ContextMenu, Tooltip)
- **Formulaires** : utiliser exclusivement `src/theme/forms.css` (`.knit-input`, `.knit-checkbox`, `.knit-btn`, `.knit-label`). **Zéro `<select>` natif** : utiliser `KnitSelect.tsx` (React) ou `createKnitSelectDom()` (widgets CM6).
- **Menus contextuels** : clic droit natif désactivé ; brancher systématiquement `contextMenuStore.show(e, items)` sur tout élément interactif (copie chemins relatif/absolu/nom/lien Markdown + révéler dans l'explorateur pour fichiers/dossiers).
- **Tooltips** : zéro tooltip OS natif ; utiliser `<Tooltip>` ou `data-tooltip` + `data-shortcut` (`TooltipContainer`).
- **Clic molette (`e.button === 1`)** : bloquer la boussole navigateur dans `onMouseDown` (`if (e.button === 1) e.preventDefault()`) et placer l'action métier uniquement dans `onAuxClick`.
- **Suppressions réversibles** : zéro modale bloquante ; double corbeille (`.knit/trash/` + OS `trash::delete`) + `toast.undoable` (8s) + `historyStore` (`Ctrl+Z` hors éditeur).
