# Templates Compacts — Orchestration Agile Niveau 2

## 1. User Story Compacte (`docs/versions/BACKLOG.md` ou `docs/versions/vX.Y.Z/sprint-N/SPRINT.md`)
```markdown
### US-[ID] : [Titre court]
- **En tant que** [rôle], **je veux** [capacité], **afin de** [bénéfice].
- **Critères d'acceptation** :
  - **Given** [état initial], **When** [action], **Then** [résultat vérifiable].
- **Impact B-043 / Versions** : [Oui/Non — demo_vault + init_templates.rs]
```

## 2. Micro-ADR (`docs/versions/adr/ADR-XX-slug.md`)
```markdown
# ADR-XX : [Titre]
> **TL;DR** : Statut: Accepté | Impact: [knit-core / knit-app]
> Décision: [1 phrase]. Alternative rejetée: [1 phrase].

## Contexte & Contrainte
- [2-3 puces factuelles]

## Décision & Contrat
- [Types / API / Garde-fous sécurité]
```

## 3. Bloc de Handoff Inter-Agents (`<= 250 tokens`)
```text
STATUS: OK | FIX_REQUIRED | VETO_BLOCKING | ESCALATED
CHANGED_FILES: [chemins relatifs séparés par virgules]
RISKS: [risques résiduels ou lignes fautives]
NEXT_ACTION: [agent suivant + commande de vérification]
```
