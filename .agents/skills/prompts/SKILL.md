---
name: prompts-ia
description: >-
  Exécute en Mode Plan l'un des 12 prompts standardisés Knit par lecture chirurgicale
  dans docs/PROMPTS_IA.md. Activer sur "fait prompt X", "réalise sprint X", "push" ou "audit typage".
---

# Skill : Prompts IA Standardisés Knit (Lecture Chirurgicale Zero-Waste)

## 1. Règle Token-FinOps Critique
`docs/PROMPTS_IA.md` pèse **84 Ko (~21 000 tokens)**. **Interdiction absolue de le lire en entier.**
Consulter l'index de plages ci-dessous ou [prompts-index.md](./references/prompts-index.md) et appeler `read_file` **uniquement** sur la plage `StartLine..EndLine` du prompt demandé (~60-90 lignes = ~450 tokens).

## 2. Table de Routage par Plages de Lignes (`docs/PROMPTS_IA.md`)
- **Prompt 1** (`fait prompt 1` — Refactoring architectural) : lignes `161` à `212`
- **Prompt 2** (`fait prompt 2` — Performance & goulets) : lignes `213` à `271`
- **Prompt 3** (`fait prompt 3` — Textes & i18n Front/Back) : lignes `272` à `333`
- **Prompt 4** (`fait prompt 4` — Audit sécurité Zero-UX-Loss) : lignes `334` à `396`
- **Prompt 5** (`fait prompt 5` — UX & Killer App) : lignes `397` à `461`
- **Prompt 6** (`fait prompt 6` — Alignement Code/Doc/Versions) : lignes `462` à `530`
- **Prompt 7** (`fait prompt 7` — Collaboration P2P & Présence) : lignes `531` à `607`
- **Prompt 8** (`fait prompt 8` — Tests, Couverture & QA) : lignes `608` à `680`
- **Prompt 9** (`fait prompt 9` — Centralisation Types/Utils/CRDT) : lignes `681` à `767`
- **Prompt 10** (`fait prompt 10` / `réalise sprint X`) : lignes `768` à `837`
- **Prompt 11** (`fait prompt 11` / `commit et push` / `push` — deps + DevSecOps + bump PATCH sur `main`) : lignes `838` à `929`
- **Prompt 12** (`fait prompt 12` / `audit typage` — TS/Rust strict & IPC) : lignes `930` à `1017`
- **Prompt Bonus** (`fait prompt bonus` — Méta-Prompt sur mesure) : lignes `1018` à `1065`

## 3. Protocole d'Exécution Obligatoire
1. Lire **uniquement** la plage de lignes du prompt ciblé dans [PROMPTS_IA.md](file:///d:/Dev/Repos/knit/docs/PROMPTS_IA.md), ainsi que `docs/CODEBASE_MAP.md` et `.knit/AI_MEMORY.md`.
2. **STRICT MODE PLAN** : analyser en lecture seule (aucune écriture de fichier au 1er tour), produire un diagnostic factuel et un Artifact *Implementation Plan* (ou plan à cases `[ ]`), puis attendre la validation explicite de l'utilisateur.
3. Lors de l'exécution validée, utiliser les commandes silencieuses `npm run check:ai` et respecter `.agents/rules/tauri-testing.md` (zéro test Browser sur flux natifs Tauri/OLE).
