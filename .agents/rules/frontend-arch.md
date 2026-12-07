---
trigger: glob
globs:
  - "knit-app/src/**/*.{ts,tsx}"
description: Architecture TypeScript strict, types centralisés, registre Doc-Driven et encodage binaire CRDT.
---

# Architecture Frontend TypeScript & Contrats

## 1. Centralisation Absolue des Types (`src/types/`)
- Tout type ou interface domaine (`FileNode`, `Tab`, `UserProfile`, `KanbanBoard`, `TaskStatus`, `DocType`, `ViewMode`, `AppViewMode`) vit dans `knit-app/src/types/` et est réexporté par `src/types/index.ts`.
- Zéro duplication de type dans les stores ou composants ; TypeScript `strict: true`, zéro `any` paresseux.

## 2. Registre Unique Doc-Driven (`docTypeRegistry.ts`)
- `knit-app/src/utils/docTypeRegistry.ts` (`CONVERTIBLE_DOC_TYPES`) est la source unique des labels, icônes (`IconName`), descriptions et templates de création (`defaultContentForDocType`).
- Toute nouvelle vue = littéral dans `src/types/views.ts` + entrée dans `docTypeRegistry.ts` + rendu dans `DocumentPane`. Ne jamais lister les types en dur dans TabBar, menus ou palette.
- **Onglet = Fichier** : la `TabBar` reste visible sur toutes les vues fichier (Markdown ou média `assets/*` -> `ImageView`). Les vues transverses (ex. Agenda global `GlobalAgendaModal`, `Ctrl+Shift+A`) s'ouvrent en modale, jamais via URL virtuelle `knit://...`.

## 3. Encodage Binaire CRDT & Modularité
- Toute conversion `Uint8Array` <-> `Base64` (Yjs, state vectors, P2P, snapshots IPC) passe exclusivement par `src/utils/encodingUtils.ts` (`uint8ArrayToBase64`, `base64ToUint8Array` par blocs de 32 Ko). Interdiction des boucles `String.fromCharCode` en `O(N^2)`.
- Isoler la logique métier complexe dans des hooks dédiés (`useKanbanBoard`, `useEditorLinks`) et composants partagés (`BaseSearchModal`) ; viser `< 300` lignes par nouveau module.
