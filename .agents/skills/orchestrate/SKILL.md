---
name: orchestrate
description: >-
  Orchestrateur Agile Antigravity à 3 vitesses (Micro-Fix, Fast-Track, Agile Complet)
  avec Artifacts, routage sous-agents isolés, handoff compact et coupe-circuit strict.
  Activer pour planifier ou piloter une tâche multi-étapes.
---

# Skill : Orchestrateur Agile Adaptatif & Coupe-Circuits

## 1. Classification & Routage (3 Vitesses)
Choisir immédiatement la vitesse minimale suffisante pour économiser les tokens :

- **Niveau 0 — Micro-Fix** *(1 fichier, < 30 lignes, zéro impact d'API/type/format coffre)* :
  1. Lecture par plage ciblée -> patch direct `edit_file`.
  2. Validation silencieuse (`npm run lint:ai` ou test ciblé).
  3. Réponse directe en <= 5 lignes (zéro Artifact, zéro sous-agent).

- **Niveau 1 — Fast-Track** *(bugfix localisé, refactoring < 4 fichiers, contrat stable)* :
  1. `developer` (patchs ciblés) -> `qa-tester` (`npm run check:ai`) -> `devsecops-ci` (si commit/push demandé).
  2. Sans Epic ni ADR ; mise à jour de `.agents/STATE.md` en fin de lot.

- **Niveau 2 — Agile Complet** *(nouvelle feature, changement d'architecture, de format coffre B-043 ou de sécurité)* :
  1. **Cadrage Agile compact** : User Story Given/When/Then dans `docs/versions/BACKLOG.md` ou le sprint actif `docs/versions/vX.Y.Z/sprint-N/SPRINT.md` + Artifact *Implementation Plan* Antigravity (`RequestFeedback: true`) + checklist `update_steps`. Template : [agile-templates.md](./references/agile-templates.md).
  2. **Architecture & Contrats (`architect` + `ui-ux` si frontend)** : ADR concis (`docs/versions/adr/` ou `.knit/AI_MEMORY.md`) + types écrits *avant* code dans `knit-app/src/types/` et signatures Rust.
  3. **Développement incrémental (`developer`)** : branche dédiée si demandée, patchs chirurgicaux, mise à jour de `docs/CODEBASE_MAP.md` (nouveaux modules) et `demo_vault/` (si B-043), commits atomiques en français.
  4. **Handoff & Hygiène Contexte** : chaque sous-agent retourne uniquement le bloc `<= 250 tokens` (`STATUS | CHANGED_FILES | RISKS | NEXT_ACTION`). Mettre à jour `.agents/STATE.md` à chaque jalon ; au-delà d'un lot majeur, recommander `/compact` ou une nouvelle conversation vierge initialisée depuis `.agents/STATE.md`.
  5. **Revues Isolées sur Diff (`reviewer` + `security-auditor` + `ui-ux` Web `:5173` si UI)** : revue restreinte à `git diff`. Tout `VETO_BLOCKING` de `security-auditor` stoppe le flux jusqu'à correction.
  6. **Qualité Silencieuse (`qa-tester`)** : exécution via `npm run check:ai` (seules les lignes en échec remontent).
  7. **Push, CI Filtrée & Release (`devsecops-ci`)** :
     - Vérifier `git status --short` (0 secret), `npm run version:ai` (6 sources) et `npm run harness:check`.
     - Surveiller la CI (`gh run watch`) ; si échec, extraire uniquement `gh run view --log-failed` (60 dernières lignes).
     - CI 100 % verte sur `main` : auto-tag SemVer -> workflow `Release` multi-OS Minisign + mise à jour `.knit/AI_MEMORY.md`.
  8. **Rétrospective Flash** : si une friction évitable a brûlé des tokens, ajuster 1 ligne dans une règle `glob` ou un script `*:ai` (sans allonger `AGENTS.md`) et livrer l'Artifact *Walkthrough*.

## 2. Coupe-Circuit Strict (Circuit Breaker)
- **Local (Code / Tests)** : **2 tentatives max** sur une même approche en échec -> changer d'hypothèse ou escalader.
- **CI Distante** : **3 tentatives max** -> au-delà, **arrêt immédiat**, écriture du diagnostic dans `.agents/STATE.md` et escalade précise à l'utilisateur.
