# ADR-19 : Harnais IA Moderne, Versionné & Personnalisable pour Coffres Knit

> **TL;DR** : Statut: Accepté | Impact: `knit-core/src/vault/harness`, `src-tauri`, `knit-app`
> Décision: Déployer un harnais modulaire piloté par le manifeste local `.knit/harness.json` avec 3 stratégies (`ManagedBlock`, `ManagedFile`, `SeedOnce`). Alternative rejetée: écrasement complet ou génération statique unique à `init_vault`.

## Contexte & Contraintes
- Le kit v1 (`write_ai_kit`) ne s'installait qu'à `init_vault`, dupliquait les règles dans chaque shim IDE et ne se mettait jamais à jour lors des évolutions de Knit.
- Les coffres synchronisés en P2P ne doivent jamais répliquer d'état machine local (`.knit/`) ni recevoir le harnais sur une coquille de join vide avant réplication.
- Les utilisateurs Windows/macOS/Linux doivent pouvoir personnaliser le harnais sans perte lors des mises à jour Knit (normalisation `\r\n` -> `\n` avant hachage BLAKE3).

## Décision & Contrat
- **Point d'entrée & Progressive Disclosure** : `AGENTS.md` + `KNIT.md` (blocs gérés) -> `.agents/rules/knit-*.md` + `user-custom.md` + `.agents/skills/knit-*/SKILL.md` -> shims IDE légers (`CLAUDE.md`, `.cursor/rules/knit.mdc`, `.github/copilot-instructions.md`, `.windsurfrules`, `.clinerules`, `.aider.conf.yml`) + `.aiignore`.
- **Manifeste local `.knit/harness.json`** : `schema_version = 2`, `knit_version`, `harness_fingerprint` (BLAKE3 canonique), `disabled`, `auto_update`, `installed_at_ms`, `updated_at_ms`, et `files` (`strategy`, `managed_hash`, `full_hash`).
- **3 stratégies** :
  1. `ManagedBlock` : seule la plage entre marqueurs `knit:managed:start` / `knit:managed:end` est mise à jour si son hash normalisé correspond au manifeste ; le reste du fichier est préservé octet par octet.
  2. `ManagedFile` : remplacé uniquement si son hash BLAKE3 normalisé correspond à `full_hash` enregistré ; sinon marqué `customized` et préservé.
  3. `SeedOnce` (`user-custom.md`, `.knit/AI_MEMORY.md`) : créé si absent, jamais écrasé.
- **Migration v1 -> v2 & Résilience** : les fichiers legacy v1 non modifiés sont migrés sans perte ; les suppressions volontaires sont respectées en mode `Auto` ; toute réinitialisation manuelle sauvegarde d'abord l'existant dans `.knit/harness-backups/<ts_ms>/`.
- **Garde-fous** : fast-path O(1), `WriteGuard` sur toute écriture sur coffre ouvert, liste blanche stricte des chemins dans `reset_harness_file`, garde `SkippedJoinShell` avant réplication P2P.
