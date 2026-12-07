---
name: harness-audit
description: >-
  Audite le budget tokens FinOps du harnais Antigravity (AGENTS.md, triggers rules,
  fichiers > 400 lignes, couverture .aiignore et dérive CODEBASE_MAP.md).
  Activer pour vérifier ou optimiser le contexte.
---

# Skill : Audit FinOps, Anti-Bloat & Hygiène du Harnais

## 1. Exécution Hors-LLM (Zéro Lecture Manuelle)
Exécuter le script déterministe qui renvoie un diagnostic structuré en <= 20 lignes :
- Multi-OS (Windows PowerShell / Linux / macOS) :
  `node .agents/skills/harness-audit/scripts/audit-tokens.mjs`
- Ou wrapper Bash :
  `bash scripts/audit-tokens.sh`

## 2. Seuils FinOps Obligatoires
- **`AGENTS.md`** : `< 90` lignes et `< 750` tokens (`octets / 4`). Zéro date, sprint actif ou changelog.
- **Règles `always_on`** : `0` visé (`<= 1` toléré en CI). Tout le reste utilise `trigger: glob` ou `trigger: model_decision`.
- **Contexte permanent total** (`AGENTS.md` + `always_on`) : **`< 800` tokens**.
- **Skills (`SKILL.md`)** : `< 100` lignes, `description` `< 35` mots ; détails déportés dans `references/` ou `scripts/`.
- **Propreté pure Antigravity** : aucun reliquat `.cursorrules`, `.cursor/`, `CLAUDE.md`, `.windsurfrules` à la racine du dépôt (hors templates produit dans `knit-core/src/vault/init_templates.rs` et `demo_vault/KNIT.md`).

## 3. Protocole Anti-Bloat & Learning Loop
1. **Fichiers sources > 400 lignes** remontés par le script : interdiction de les lire en entier (utiliser `StartLine`/`EndLine` <= 200 L) ; lors d'une refonte sur l'un d'eux, extraire un sous-module/hook `< 300` lignes.
2. **Gros fichiers hors `.aiignore`** (> 40 Ko non-code) : ajouter immédiatement le motif correspondant dans `.aiignore`.
3. **Learning Loop sans inflation** : tout nouveau garde-fou issu d'un bug remplace/affine une règle `glob` existante, un test unitaire ou une vérification dans `scripts/check-harness.mjs` — ne **jamais** empiler d'historique dans `AGENTS.md`.
4. **Synchronisation `CODEBASE_MAP.md`** : si de nouveaux modules ont été créés, régénérer ou aligner `docs/CODEBASE_MAP.md` (`node scripts/generate-map.mjs --check`).
