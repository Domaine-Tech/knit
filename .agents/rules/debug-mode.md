---
trigger: model_decision
description: Charger lors de la création ou modification d'une vue Doc-Driven, du Header ou d'un inspecteur HUD du Mode Debug Global (B-056).
---

# Règle B-056 : Mode Debug Global Unifié

- **Déclencheur unique** : un seul bouton de debug dans toute l'application, situé dans `knit-app/src/components/Header/Header.tsx` (`Ctrl+Alt+D` + palette). Interdiction absolue d'ajouter un bouton debug local dans `TabBar` ou dans une vue.
- **API centralisée** : consommer `useDebugMode()` (`src/hooks/useDebugMode.ts`) et enregistrer les métriques via `useRegisterDebugStats(key, report)` sur `src/stores/debugStore.ts` (exposé sur `window.__KNIT_DEBUG__`).
- **HUD de vue** : encapsuler l'overlay dans `components/Debug/ViewDebugHUDShell.tsx` (`position: absolute; bottom: 0` dans un parent `position: relative`, zéro décalage géométrique, zéro émoji).
- **Blocs de code CM6** : maintenir le pattern bijectif (`CodeBlockCardWidget` hors curseur, source intégrale dès entrée du curseur sans artefact `.cm-activeLine`).
