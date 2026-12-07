import { parseKanbanMarkdown, serializeKanbanMarkdown } from './kanbanParser';

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

// 1. Préservation de `type: table` sans injection forcée de `type: kanban`
const tableDoc = `---
type: table
title: "Suivi"
---

# Suivi

## À faire
- [ ] Vérifier contrat
`;
const parsedTable = parseKanbanMarkdown(tableDoc);
const serializedTable = serializeKanbanMarkdown(parsedTable);
assert(serializedTable.includes('type: table'), 'type: table doit être préservé');
assert(!serializedTable.includes('type: kanban'), 'type: kanban ne doit pas être injecté');

// 2. Préservation des sous-tâches indentées et des paragraphes/blocs de code
const richDoc = `---
type: kanban
title: "Board"
---

## À faire
- [ ] Tâche parente
  - [ ] Sous-tâche indentée
  Note de précision

Un paragraphe libre dans la colonne.

\`\`\`ts
- ceci n'est pas une carte
\`\`\`
`;
const parsedRich = parseKanbanMarkdown(richDoc);
assert(parsedRich.columns[0].cards.length === 1, 'les sous-puces et fences ne doivent pas devenir des cartes');
assert(
  (parsedRich.columns[0].cards[0].subLines?.length ?? 0) === 2,
  'les 2 sous-lignes indentées doivent être préservées'
);
const serializedRich = serializeKanbanMarkdown(parsedRich);
assert(serializedRich.includes('  - [ ] Sous-tâche indentée'), 'sous-tâche préservée');
assert(serializedRich.includes('Un paragraphe libre dans la colonne.'), 'paragraphe libre préservé');
assert(serializedRich.includes("- ceci n'est pas une carte"), 'bloc de code préservé');

console.log('[kanbanParser] OK — préservation type:table, sous-tâches et blocs libres');
