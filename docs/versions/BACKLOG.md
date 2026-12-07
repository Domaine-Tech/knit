# 📋 Backlog Global — Knit

> Ce fichier est la source de vérité pour toutes les tâches du projet.
> Il peut être modifié **à tout moment**, y compris en milieu de sprint.
>
> Dernière mise à jour : 2026-10-25

---

## Légende

| Icône | Statut | | Icône | Priorité |
|---|---|---|---|---|
| 💡 | Nouveau | | 🔴 | Critique |
| 📋 | Planifié | | 🟠 | Haute |
| 🔄 | En cours | | 🟡 | Moyenne |
| ✅ | Terminé | | 🟢 | Basse |
| ❌ | Annulé | | | |
| ⏸️ | Suspendu | | | |

---

## v0.1.0 — Éditeur Local

> L'application ouvre un dossier, affiche et édite des fichiers `.md`, et reste synchronisée avec le système de fichiers.

### Sprint 1 — Fondations

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-001 | Scaffolder le projet Tauri v2 + React | 🔴 | ✅ | Sprint 1 |
| B-002 | Intégrer CodeMirror 6 avec `@codemirror/lang-markdown` | 🔴 | ✅ | Sprint 1 |
| B-002a | Recherche locale & remplacement (`Ctrl+F`, `Ctrl+H` via `@codemirror/search`) | 🔴 | ✅ | Sprint 1 |
| B-003 | Créer le composant Sidebar (arbre de fichiers) | 🟠 | ✅ | Sprint 1 |
| B-003b | Système d'onglets (Multi-tabs, clic molette open/close, drag & drop, Ctrl+W/Tab) | 🔴 | ✅ | Sprint 1 |
| B-004 | Implémenter la lecture/écriture de fichiers via Tauri IPC | 🔴 | ✅ | Sprint 1 |
| B-005 | Créer le Design Token System (CSS variables) | 🟠 | ✅ | Sprint 1 |
| B-006 | Implémenter le thème clair/sombre + slider hue | 🟡 | ✅ | Sprint 1 |
| B-006a | Intégrer les icônes Reicon (style Duotone) adaptées à `--knit-hue` | 🟠 | ✅ | Sprint 1 |
| B-006b | Système de Toast centralisé (bottom-right, animations, store optimisé) | 🟠 | ✅ | Sprint 1 |
| B-006c | Système de Menu Contextuel centralisé (clic droit personnalisé, désactivation natif) | 🟠 | ✅ | Sprint 1 |

### Sprint 2 — CRDT & File Watcher

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-007 | Intégrer Yjs avec `y-codemirror.next` | 🔴 | ✅ | Sprint 2 |
| B-008 | Implémenter le File Watcher Rust (crate `notify`) | 🔴 | ✅ | Sprint 2 |
| B-009 | Implémenter le WriteGuard (triple garde anti-boucle) | 🔴 | ✅ | Sprint 2 |
| B-010 | Boucle CRDT ↔ FS (écriture `.md` depuis CRDT, injection depuis watcher) | 🔴 | ✅ | Sprint 2 |
| B-011 | Parseur YAML frontmatter (lecture/écriture) | 🟠 | ✅ | Sprint 2 |
| B-011a | Gestion du presse-papier & paste d'images (`Ctrl+V`, Drag&Drop vers `assets/`) | 🟠 | ✅ | Sprint 2 |
| B-011b | Refactoring automatique des liens (mise à jour auto lors du déplacement/renommage) | 🔴 | ✅ | Sprint 2 |
| B-012 | Test d'intégration : modifier un `.md` dans Cursor → mise à jour dans Knit | 🟠 | ✅ | Sprint 2 |
| B-012a | Suppression réversible dans la Corbeille de l'OS (Win/Mac/Linux) & Undo | 🟠 | ✅ | Sprint 2 |
| B-012b | Résoudre le staging `.knit/trash` & restauration OS native préservant le chemin d'origine | 🟠 | ✅ | Sprint 2 |

---

## v0.2.0 — Réseau P2P

> Deux instances de Knit sur deux PC se synchronisent en temps réel via P2P.

### Sprint 3 — Iroh & Transport

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-013 | Intégrer Iroh dans le backend Rust de Tauri | 🔴 | ✅ | Sprint 3 |
| B-014 | Implémenter le transport Yjs sur les streams QUIC d'Iroh | 🔴 | ✅ | Sprint 3 |
| B-015 | Générer et gérer les keypairs Ed25519 (identité pair) | 🔴 | ✅ | Sprint 3 |
| B-016 | Implémenter la découverte LAN via mDNS (`mdns-sd`) | 🟠 | ✅ | Sprint 3 |
| B-017 | Implémenter le protocole d'invitation (code `knit://join/...`) | 🟠 | ✅ | Sprint 3 |
| B-017a | Synchronisation P2P des médias (`assets/`) via Iroh Blobs | 🟠 | ✅ | Sprint 3 |

### Sprint 4 — Résilience & Offline

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-018 | Gestion de la déconnexion/reconnexion (rejouer les ops manquées) | 🔴 | ✅ | Sprint 4 |
| B-019 | Implémenter les snapshots/compaction Yjs (toutes les 200 ops) | 🟠 | ✅ | Sprint 4 |
| B-020 | Stocker les snapshots dans `.knit/snapshots/` | 🟡 | ✅ | Sprint 4 |
| B-020a | Profil utilisateur enrichi (Nom, Prénom, Email, Rôle & Statut) dans `.knit/identity/profile.json` & UI | 🟠 | ✅ | Sprint 4 |
| B-020b | Synchronisation P2P d'avatars personnalisés via Iroh Blobs & fallback initiales | 🟠 | ✅ | Sprint 4 |
| B-020c | Signatures cryptographiques Ed25519 des snapshots, Privacy Toggle & interfaçage Git auto | 🟡 | ✅ | Sprint 4 |
| B-021 | Test : 2 PC en LAN synchronisent un coffre-fort en temps réel | 🔴 | ✅ | Sprint 4 |
| B-022 | Test : un PC hors-ligne pendant 1h resynchronise correctement | 🟠 | ✅ | Sprint 4 |

---

## v0.3.0 — Vues Projet & Mermaid

> Transformer les fichiers `.md` en vues dynamiques et rendre les diagrammes Mermaid.

### Sprint 5 — Kanban & Navigation Clavier

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-023 | Vue Kanban : fichiers `.md` dédiés (`type: kanban`) avec colonnes personnalisables illimitées | 🔴 | ✅ | Sprint 5 |
| B-024 | Vue Tableau : liste filtrable/triable/exportable pour chaque fichier Kanban | 🟠 | ✅ | Sprint 5 |
| B-025 | Drag & Drop Kanban (déplacer une carte réorganise les sections `##` dans le fichier `.md`) | 🟠 | ✅ | Sprint 5 |
| B-026 | Recherche globale dans tout le coffre (`Ctrl+Shift+F` avec snippets) | 🔴 | ✅ | Sprint 5 |
| B-026a | Quick Switcher (`Ctrl+O`) & Palette de commandes (`Ctrl+P`) (Obsidian) | 🔴 | ✅ | Sprint 5 |
| B-026b | WikiLinks bidirectionnels `[[Note]]` avec autocomplétion (Obsidian) | 🟠 | ✅ | Sprint 5 |
| B-026c | Système de Tags (`#inline` et `tags: [...]` en frontmatter, volet de filtres) | 🟠 | ✅ | Sprint 5 |

### Sprint 6 — Doc-Driven Views, Mermaid Inline & Polish Éditeur

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-026d | Architecture "Doc-Driven Views" (résolution auto par onglet via `type: ...`, élimination vue globale rigide) | 🔴 | ✅ | Sprint 6 |
| B-026e | TabBar universelle persistante (visible sur toutes les vues, icônes dynamiques par type de doc) | 🔴 | ✅ | Sprint 6 |
| B-026f | Menus contextuels de conversion de type de document (TreeNode, TabBar, Toolbar avec mise à jour YAML) | 🟠 | ✅ | Sprint 6 |
| B-030d | Bouton Source universel (`</>` ↔ Rendu) & Déclencheurs de création (TabBar `+`, Slash `/kanban`) | 🟠 | ✅ | Sprint 6 |
| B-027 | Rendu Mermaid inline dans n'importe quel fichier `.md` classique (WidgetType CodeMirror 6) | 🔴 | ✅ | Sprint 6 |
| B-028 | Coloration syntaxique Mermaid (`codemirror-lang-mermaid`) | 🟠 | ✅ | Sprint 6 |
| B-029 | Thème Mermaid synchronisé avec `--knit-hue` et mode sombre | 🟡 | ✅ | Sprint 6 |
| B-030 | Mode interactif code ↔ rendu (clic sur le diagramme pour éditer la source) | 🟠 | ✅ | Sprint 6 |
| B-031 | Optimisation de rendu : debounce 300ms et cache SVG pour éviter les saccades | 🟡 | ✅ | Sprint 6 |
| B-030a | Menu Slash Command (`/`) & Callouts GFM (`> [!NOTE]`) (Notion) | 🟠 | ✅ | Sprint 6 |
| B-030b | Multi-onglets & Split View (`Ctrl+\`) avec synchronisation d'état indépendante (Obsidian) | 🟡 | ✅ | Sprint 6 |
| B-030c | Mode Live Preview (style Obsidian : masquer balises Markdown hors curseur) | 🔴 | ✅ | Sprint 6 |
| B-030e | Confort de lecture centré (760px) & Bascule "Pleine Largeur" (style Notion) | 🟡 | ✅ | Sprint 6 |
| B-044 | Curseur Fantôme & Présence Visuelle des Agents IA (Ghost Cursor) | 🟠 | ✅ | Sprint 6 |
| B-045 | Générateur de Contexte IA en 1 Clic (Context Packager `Ctrl+Shift+C`) | 🟡 | ✅ | Sprint 6 |
| B-046 | Pliage Hiérarchique de Sections (Heading Fold / Collapse `Ctrl+Alt+[` / `]`) | 🟡 | ✅ | Sprint 6 |
| B-048 | Section "Favoris / Épinglés" en Tête de Sidebar (Pinned Notes) | 🟠 | ✅ | Sprint 6 |
| B-052 | Moteur d'Autocomplétion Universel & Indexation Incrémentale Multi-Vues (Deep-links `[[Note#Titre]]`, ancres `[[#Titre]]`, `@date`, `@collaborateur`, `:emoji:`, `#tag`, actif Éditeur/Kanban/Table) | 🔴 | ✅ | Sprint 6 |
| B-053 | Smart UX d'Écriture & Navigation (Smart Paste URL/image sur sélection, Auto-wrap, Tableaux `Tab`/`Entrée`, Hover preview flottant, raccourci Note Quotidienne `Ctrl+Shift+J`, panneau Backlinks) | 🟠 | ✅ | Sprint 6 |
| B-054 | Norme Tâches Étendues Markdown & Indicateurs de Progrès (États `- [ ]`, `- [/]`, `- [x]`, `- [-]`, `- [?]`, `- [>]`, `- [!]`, priorités `!p1`..`!p3`, barre 2px projetée sous `#`, synchro Kanban) | 🟠 | ✅ | Sprint 6 |
| B-055 | Mode Zen & Focus Absolu (`Ctrl+Shift+F`) et Optimisation Performance (Lazy-rendering `IntersectionObserver`, WriteGuard 250ms debounce) | 🟡 | ✅ | Sprint 6 |
| B-056 | Mode Debug Global Unifié & Inspecteurs Multi-Vues (Bouton Header unique `debugStore`, HUD overlay temps réel, métriques pixel-perfect 0px, rendu bijectif unifié des blocs de code) | 🟡 | ✅ | Sprint 6 |


---

## v0.4.0 — Requêtes Dynamiques & Vues Visuelles Avancées

> Enrichir le coffre de blocs dynamiques interactifs (style Dataview/Notion Rollup) et de formats visuels immersifs déclarés (`type: ...`).

### Sprint 6bis — Moteur Dataview & Blocs Dynamiques

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-031e | Moteur de requêtes Frontmatter & Indexation locale en mémoire (`vaultStore.queryFiles()`) | 🔴 | ✅ | Sprint 6bis |
| B-031f | Bloc dynamique `knit-files` : index automatique d'un dossier (fichiers, icônes, date de mise à jour) | 🟠 | ✅ | Sprint 6bis |
| B-031g | Bloc dynamique `knit-query` : tableaux et listes filtrables style Dataview (`from`, `where`, `columns`) | 🔴 | ✅ | Sprint 6bis |
| B-031h | Bloc dynamique `knit-toc` : sommaire automatique cliquable de la note courante basé sur les titres | 🟠 | ✅ | Sprint 6bis |
| B-031i | Bloc dynamique `knit-tasks` : agrégateur transversal de cases à cocher `- [ ]` synchronisé via CRDT | 🟠 | ✅ | Sprint 6bis |
| B-031j | Déclencheurs Slash command (`/sommaire`, `/fichiers`, `/requete`, `/taches-globales`) | 🟡 | ✅ | Sprint 6bis |
| B-047 | Assistant Visuel de Tableaux Markdown (Interactive Table Helper avec navigation `Tab`) | 🟠 | ✅ | Sprint 6bis |

#### Suivis post-clôture 6bis

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-047a | Toolbar tableaux : alignement G/C/D sur la **colonne sous curseur** (avec badge Col. X/Y) | 🟡 | ✅ | Sprint 6bis |
| B-057 | Unifier l'index Frontmatter TS avec `KnitSuggestIndex` Rust (éviter double scan à long terme) | 🟠 | ✅ | — |
| B-058 | Extraire `useSidebarTree` / `useNetworkSession` (découplage P2 Prompt 9 — Sidebar ~743 L, NetworkModal ~521 L) | 🟡 | ✅ | Prompt 1 |

### Sprint 6ter — Vues Immersives (Canvas, Calendrier & Diaporama)

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-031a | Agenda & Échéancier Global du Coffre (`type: calendar` / vue globale, extraction `@dates` et `@heures`, attribution `@collaborateur` ou coffre `@vault`, filtrage 'Mes tâches & Vault', drag-and-drop bidirectionnel) | 🔴 | ✅ | Sprint 6ter |
| B-031b | Vue Canvas / Tableau Blanc infini (`type: canvas`, cartes déplaçables & connecteurs fléchés) | 🔴 | ✅ | Sprint 6ter |
| B-031c | Vue Diaporama / Présentation (`type: slides`, séparateur `---`, mode plein écran) | 🟡 | ✅ | Sprint 6ter |
| B-031d | Vue Galerie / Database (`type: gallery`, cartes visuelles avec bannière et métadonnées) | 🟡 | ✅ | Sprint 6ter |
| B-049 | Vue Graphe Local Interactive (Local Graph View 2D basé sur WikiLinks & Backlinks) | 🟠 | ✅ | Sprint 6ter |
| B-059 | Support sécurisé du HTML standardisé en Live Preview & Rendu (Whitelist inline : `<kbd>`, `<u>`, `<mark>`, `<sub>`, `<sup>`, `<br>` ; Blocs repliables : `<details>`/`<summary>` ; Sanitizer strict anti-XSS) | 🟡 | ✅ | Sprint 6ter |

---

## v1.0.0 — Production Release

> Application complète, polie, distribuable.

### Sprint 7 — Wizard & Finalisation

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-032 | Wizard d'initialisation : flux "Créer un coffre-fort" | 🔴 | ✅ | Sprint 7 |
| B-033 | Wizard d'initialisation : flux "Rejoindre un coffre-fort" | 🔴 | ✅ | Sprint 7 |
| B-034 | Page de paramètres (thème, hue, réseau) | 🟠 | ✅ | Sprint 7 |
| B-034a | Corbeille 100% intégrée (.knit/trash/) : réglage dans les paramètres (OS vs Knit), volet dédié avec prévisualisation, restauration ciblée et vidage | 🟠 | ✅ | Sprint 7 |
| B-035 | Présence collaborative (avatars sidebar, infobulle, téléportation, curseurs sobres) | 🟡 | ✅ | Sprint 7 |
| B-035b | Volet Historique de versions & Time Travel (Diff visuel + Restauration) | 🟠 | ✅ | Sprint 7 |
| B-036 | Créer le fichier `.knitshare` et la structure par défaut | 🟠 | ✅ | Sprint 7 |
| B-017b | Appairage P2P LAN Simplifié (Code PIN éphémère à 6 chiffres & QR Code dynamique pour inviter sans clé 64 chars) | 🟠 | ✅ | Sprint 7 |
| B-043 | Kit Universel Multi-Agents IA & Registre de Mémoire Persistante (`.knit/AI_MEMORY.md`, Cursor `.cursor/rules/`, Claude `CLAUDE.md`, Antigravity `.agents/skills/`, Copilot, etc.) | 🔴 | ✅ | Sprint 7 |
| B-043a | Playbook d'exploitation Knit pour agents IA (à l'init du coffre) : doc générée (`GUIDE_IA.md` ou section riche de `KNIT.md`) pour maximiser les capacités Knit au service de l'humain — tâches B-054, Doc-Driven Views, blocs `knit-*`, slash, WikiLinks, assets, conventions de dossiers, handoff `AI_MEMORY` ; coché avec B-043 dans le Wizard | 🔴 | ✅ | Sprint 7 |
| B-051 | Mode "Réseau Local Strict / Air-Gapped" (LAN-Only Toggle désactivant les relays WAN) | 🟡 | ✅ | Sprint 7 |

### Sprint 8 — Packaging Multi-OS, CI/CD Automatisée & Auto-Updater

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-037 | Installateur Windows (`.exe` NSIS moderne & `.msi` signés via Tauri v2) | 🔴 | ✅ | Sprint 8 |
| B-038 | Installateur Linux (`.AppImage` universel & paquet `.deb` Debian/Ubuntu) | 🔴 | ✅ | Sprint 8 |
| B-038a | Bundle macOS natif (`.dmg` interactif & `.app` Universal Binary Apple Silicon + Intel) | 🔴 | ✅ | Sprint 8 |
| B-038b | Pipeline CI/CD GitHub Actions multi-OS (Matrix `windows-latest`, `macos-latest`, `ubuntu-22.04`, `tauri-action`, rust-cache & publication release automatique) | 🔴 | ✅ | Sprint 8 |
| B-038c | Système de Mise à Jour Automatique In-App (Tauri v2 Updater, signature cryptographique Minisign, manifeste `latest.json` & dialogue UI de mise à jour 1-clic) | 🔴 | ✅ | Sprint 8 |
| B-038d | Optimisation des binaires & profils de release (Cargo `[profile.release]` LTO fat, `strip = true`, `codegen-units = 1`, `panic = "abort"`, bundle Vite optimisé) | 🟠 | ✅ | Sprint 8 |
| B-039 | Notifications système (nouveau pair connecté, sync terminée, mise à jour disponible) | 🟡 | ✅ | Sprint 8 |
| B-040 | Tray icon avec menu contextuel et indicateur d'état réseau | 🟡 | ✅ | Sprint 8 |
| B-041 | Tests end-to-end automatisés (Tauri + 2 pairs virtuels en simultané) | 🟠 | ✅ | Sprint 8 |
| B-041a | Virtualisation de l'arborescence (Windowing Sidebar pour 50 000+ notes sans lag) | 🟠 | ✅ | Sprint 8 |
| B-050 | Cache LRU des Documents CRDT & Libération Mémoire (LRU Doc Cache max 20 Y.Docs) | 🟠 | ✅ | Sprint 8 |
| B-042 | README final + screenshots + documentation utilisateur | 🟠 | ✅ | Sprint 8 |
| B-114 | Réplication initiale du coffre au join par manifeste (fichiers manquants, sans écraser un autre coffre) | 🔴 | ✅ | Sprint 10 |
| B-115 | Visibilité arbre : build exclus ; `.knit`/dots listés (masqués UI, toggle œil) ; purge index/localContents à la bascule coffre | 🟡 | ✅ | UX post-S7 |
| B-116 | Registre local des coffres + VaultSwitcher (`Ctrl+Shift+O`) ; Wizard si dossier sans `.knitshare` (Vite + Tauri) | 🟠 | ✅ | UX post-S7 |

---

## v1.1.0 — Mise à Jour Fluide

### Sprint 9 — Vérification non bloquante & auto-update moderne

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-117 | Vérification non bloquante (démarrage différé ~8 s, intervalle 6 h, manuel) et états d'erreur distincts | 🔴 | ✅ | Sprint 9 |
| B-118 | Téléchargement arrière-plan, politique `auto \| notify \| manual`, ignorer une version | 🔴 | ✅ | Sprint 9 |
| B-119 | UI : bandeau Header, barre de progression, toast de redémarrage, modale de notes | 🟠 | ✅ | Sprint 9 |
| B-120 | Entrées tray « Vérifier les mises à jour » / « Redémarrer pour appliquer » | 🟠 | ✅ | Sprint 9 |
| B-121 | Tests de la logique pure (progression cumulée, skip, no-op web) | 🟡 | ✅ | Sprint 9 |

---

## v1.2.0 — Personnes et coffres distincts

> Livré. Les 6 sources de version sont **1.2.0**.

### Sprint 10 — Identité personne, garde-fou de coffre, manifeste

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-114 | Réplication au join par manifeste (clôture) | 🔴 | ✅ | Sprint 10 |
| B-122 | Identité personne hors coffre (profil + clé dans le répertoire applicatif, verrou de slot) | 🔴 | ✅ | Sprint 10 |
| B-123 | `id` + `nom` dans `.knitshare`, handshake `vault_id`, refus si les coffres diffèrent | 🔴 | ✅ | Sprint 10 |
| B-124 | Persistance des updates Yjs de fichiers fermés dans `.knit/crdt-state` | 🟠 | ✅ | Sprint 10 |

---

## Post-v1.2.0 — Harnais IA de Coffre

### US-B-125 : Harnais IA moderne, auto-installé, versionné et personnalisable
- **En tant que** créateur ou utilisateur d'un coffre Knit, **je veux** un harnais IA moderne auto-installé (s'il est absent), mis à jour avec les versions de Knit et personnalisable sans perte, **afin de** guider les agents IA externes tout en gardant mes conventions d'équipe.
- **Critères d'acceptation** :
  - **Given** un coffre sans harnais (hors coquille de join P2P et hors opt-out), **When** le coffre est créé ou ouvert, **Then** le harnais modulaire (`AGENTS.md`, `KNIT.md`, `.agents/rules/`, `.agents/skills/`, shims IDE, `.aiignore`, `.knit/harness.json`) est installé.
  - **Given** une nouvelle version de Knit ou des templates, **When** un coffre avec `auto_update: true` est ouvert, **Then** les blocs/fichiers gérés non modifiés sont mis à jour tandis que les ajouts hors marqueurs et fichiers personnalisés sont préservés.
  - **Given** les Paramètres -> Harnais IA, **When** l'utilisateur inspecte, bascule l'auto-update ou réinitialise un fichier, **Then** une sauvegarde `.knit/harness-backups/` est créée avant réinitialisation et `user-custom.md` / `AI_MEMORY.md` ne sont jamais écrasés.
- **Impact B-043 / Versions** : Oui — `demo_vault/`, `knit-core/src/vault/harness/`, `init_templates.rs`.

| # | Tâche | Priorité | Statut | Sprint |
|---|---|---|---|---|
| B-125 | Harnais IA moderne de coffre : moteur `harness/`, auto-install, sync versionnée `.knit/harness.json`, blocs gérés, UI Paramètres | 🔴 | ✅ | Post-v1.2.0 |

---

## Backlog non planifié (post-v1.0.0)

> Idées et fonctionnalités à planifier dans de futures versions.

| # | Tâche | Priorité | Statut |
|---|---|---|---|
| B-102 | Système de permissions par fichier/dossier | 🟡 | 💡 |
| B-103 | Journal d'activité (activity feed) | 🟢 | 💡 |
| B-104 | Templates de tâches et pages wiki (`.knit/templates/`) | 🟢 | 💡 |
| B-105 | CLI `knit daemon` (mode headless) | 🟡 | 💡 |
| B-106 | CLI `knit new tache "Nom"` (création rapide) | 🟢 | 💡 |
| B-107 | Export/Import Git (commit & push intégré) | 🟡 | 💡 |
| B-108 | Système de plugins pour vues custom | 🟢 | 💡 |
| B-110 | Diagrammes Mermaid avancés : `gantt`, `classDiagram` | 🟡 | 💡 |
| B-111 | Diagrammes Mermaid complexes : `pie`, `mindmap`, `timeline`, `gitGraph` | 🟢 | 💡 |
| B-113 | Application mobile (Tauri mobile) | 🟢 | 💡 |
