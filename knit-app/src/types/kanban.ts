/**
 * Types relatifs aux tableaux Kanban et statuts de tâches Markdown
 */

import type { RefObject } from 'react';

export type TaskStatus = ' ' | '/' | 'x' | '-' | '?' | '>' | '!';

/** Priorité inline Markdown (`!p1` … `!p3`) — partagée Kanban / Agenda. */
export type TaskPriority = 'p1' | 'p2' | 'p3';

export interface KanbanCard {
  id: string;
  title: string;
  completed: boolean;
  status: TaskStatus;
  priority?: TaskPriority;
  rawText: string;
  /** Sous-lignes indentées (sous-tâches, notes) préservées lors de la sérialisation. */
  subLines?: string[];
}

export interface KanbanColumn {
  id: string;
  title: string;
  color?: string;
  cards: KanbanCard[];
  /** Lignes libres (paragraphes, blocs de code, ###, callouts) préservées dans la colonne. */
  extraLines?: string[];
}

export interface KanbanBoard {
  frontmatter: string;
  title: string;
  preamble: string;
  columns: KanbanColumn[];
}

export interface CardMetadata {
  cleanTitle: string;
  tags: string[];
  wikiLinks: string[];
  priority?: TaskPriority;
  assignee?: string;
  dueDate?: string;
}

export interface UseKanbanBoardProps {
  activeFilePath?: string | null;
  activeFileContent?: string;
  onUpdateContent: (path: string, content: string) => void;
}

export interface MoveCardOptions {
  cardId: string;
  sourceColumnId: string;
  targetColumnId: string;
  /** Slot d'insertion. Absent : la carte est ajoutée en fin de colonne cible. */
  insertIndex?: number;
}

export type MoveCardOutcome =
  | 'missing-source'
  | 'missing-card'
  | 'missing-target'
  | 'noop'
  | 'reordered'
  | 'moved';

export interface MoveCardResult {
  outcome: MoveCardOutcome;
  cardTitle: string;
  cardId: string;
  fromColumn: string;
  toColumn: string;
  fromIndex: number;
  toIndex: number;
}

export interface KanbanDragInfo {
  cardId: string;
  sourceColumnId: string;
}

export interface KanbanDropSlot {
  columnId: string;
  index: number;
}

/** Options du hook `useKanbanDnD`. */
export interface UseKanbanDnDOptions {
  boardRef: RefObject<KanbanBoard>;
  moveCard: (options: MoveCardOptions) => MoveCardResult;
}

