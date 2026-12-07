/**
 * Métriques légères de l'éditeur actif pour la Status Bar (zéro re-render App).
 */
export interface EditorStatusSnapshot {
  path: string | null;
  line: number;
  col: number;
  words: number;
  chars: number;
  readingMin: number;
}

const EMPTY: EditorStatusSnapshot = {
  path: null,
  line: 1,
  col: 1,
  words: 0,
  chars: 0,
  readingMin: 0,
};

type Listener = () => void;

class EditorStatusStore {
  private snapshot: EditorStatusSnapshot = EMPTY;
  private listeners: Set<Listener> = new Set();

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  public getSnapshot = (): EditorStatusSnapshot => this.snapshot;

  public update(next: EditorStatusSnapshot): void {
    const prev = this.snapshot;
    if (
      prev.path === next.path &&
      prev.line === next.line &&
      prev.col === next.col &&
      prev.words === next.words &&
      prev.chars === next.chars
    ) {
      return;
    }
    this.snapshot = next;
    this.listeners.forEach((l) => l());
  }

  public clearIfPath(path: string): void {
    if (this.snapshot.path === path) {
      this.snapshot = EMPTY;
      this.listeners.forEach((l) => l());
    }
  }
}

export const editorStatusStore = new EditorStatusStore();
