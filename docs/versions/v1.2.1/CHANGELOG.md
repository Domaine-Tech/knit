# Changelog — v1.2.1

> Patch de modernisation produit, UX et harnais IA. Les 6 sources de version sont `1.2.1`. Protocole P2P compatible `1.2.0`.

## Nouveautés
- **Harnais IA de coffre moderne v2.1 (`B-125`, `ADR-19`)** : moteur `knit-core/src/vault/harness/` avec installation automatique si absent (hors coquille join P2P et opt-out), mise à jour versionnée liée aux versions de Knit via `.knit/harness.json`, blocs gérés préservant les notes utilisateur (`ManagedBlock` / `ManagedFile` / `SeedOnce`), migration douce v1 → v2, sous-agents `.agents/agents/vault-editor.md` et `vault-architect.md`, et onglet **Paramètres → Harnais IA** avec sauvegarde avant réinitialisation (`.knit/harness-backups/`).
- **Harnais Dev Antigravity** : ajout de `.agents/agents/ui-ux.md` et alignement Token-FinOps.
- **UX, Éditeur & Vues Doc-Driven (Lots A–F)** : unification des 12 modales (`ModalShell`, `DialogHost` sans `window.prompt`/`confirm`), barre de statut (`StatusBar`), breadcrumbs + TOC `OutlinePanel`, préférences éditeur + onglet raccourcis, redémarrage P2P live, Split horizontal + transfert d'onglets, vue `GfmTableView` éditable/triable/exportable CSV, parser Kanban sans perte, `CanvasView` enrichi, zoom `ImageView`, grille `SlidesView`, filtres/tri `GalleryView`, modèles `.knit/templates/` et export HTML/PDF.

## Corrections & Sécurité
- Suppression de l'import inutilisé `fs4::FileExt` dans `knit-core/src/vault/person.rs`.
- Durcissement de `printActiveNote` dans `exportUtils.ts` (`iframe.srcdoc` sans `document.write`), `open_external_path` Windows sans `cmd /c start`, et mise à jour `dompurify` (`npm audit` : 0 vulnérabilité high/critical).
- Commandes disque `vault.rs`/`markdown.rs` exécutées sous `run_blocking` (`spawn_blocking`), listes YAML multi-lignes et cache processus sur tags/index.
