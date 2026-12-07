/**
 * Préférences locales de l'éditeur (police, interligne, largeur lecture, numéros, journal).
 */
export interface EditorPrefs {
  fontSize: number;
  lineHeight: number;
  readingWidth: number;
  showLineNumbers: boolean;
  spellcheck: boolean;
  dailyNoteFolder: string;
}

const STORAGE_KEY = 'knit-editor-prefs';

export const DEFAULT_EDITOR_PREFS: EditorPrefs = {
  fontSize: 14,
  lineHeight: 1.6,
  readingWidth: 760,
  showLineNumbers: true,
  spellcheck: false,
  dailyNoteFolder: 'journal',
};

function loadPrefs(): EditorPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EDITOR_PREFS };
    const parsed = JSON.parse(raw) as Partial<EditorPrefs>;
    return {
      fontSize: clampNum(parsed.fontSize, 11, 22, DEFAULT_EDITOR_PREFS.fontSize),
      lineHeight: clampNum(parsed.lineHeight, 1.2, 2.2, DEFAULT_EDITOR_PREFS.lineHeight),
      readingWidth: clampNum(parsed.readingWidth, 560, 1200, DEFAULT_EDITOR_PREFS.readingWidth),
      showLineNumbers:
        typeof parsed.showLineNumbers === 'boolean'
          ? parsed.showLineNumbers
          : DEFAULT_EDITOR_PREFS.showLineNumbers,
      spellcheck:
        typeof parsed.spellcheck === 'boolean'
          ? parsed.spellcheck
          : DEFAULT_EDITOR_PREFS.spellcheck,
      dailyNoteFolder:
        typeof parsed.dailyNoteFolder === 'string' && parsed.dailyNoteFolder.trim()
          ? parsed.dailyNoteFolder.trim().replace(/^\/+|\/+$/g, '')
          : DEFAULT_EDITOR_PREFS.dailyNoteFolder,
    };
  } catch {
    return { ...DEFAULT_EDITOR_PREFS };
  }
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function applyCssVars(prefs: EditorPrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--knit-editor-font-size', `${prefs.fontSize}px`);
  root.style.setProperty('--knit-editor-line-height', `${prefs.lineHeight}`);
  root.style.setProperty('--knit-reading-width', `${prefs.readingWidth}px`);
}

type Listener = () => void;

class EditorPrefsStore {
  public prefs: EditorPrefs = loadPrefs();
  private listeners: Set<Listener> = new Set();

  constructor() {
    applyCssVars(this.prefs);
  }

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  public getSnapshot = (): EditorPrefs => this.prefs;

  public update(partial: Partial<EditorPrefs>): void {
    const next: EditorPrefs = {
      fontSize: clampNum(partial.fontSize ?? this.prefs.fontSize, 11, 22, this.prefs.fontSize),
      lineHeight: clampNum(partial.lineHeight ?? this.prefs.lineHeight, 1.2, 2.2, this.prefs.lineHeight),
      readingWidth: clampNum(partial.readingWidth ?? this.prefs.readingWidth, 560, 1200, this.prefs.readingWidth),
      showLineNumbers: partial.showLineNumbers ?? this.prefs.showLineNumbers,
      spellcheck: partial.spellcheck ?? this.prefs.spellcheck,
      dailyNoteFolder:
        typeof partial.dailyNoteFolder === 'string' && partial.dailyNoteFolder.trim()
          ? partial.dailyNoteFolder.trim().replace(/^\/+|\/+$/g, '')
          : this.prefs.dailyNoteFolder,
    };
    this.prefs = next;
    applyCssVars(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignorer quota
    }
    this.listeners.forEach((l) => l());
  }

  public reset(): void {
    this.update(DEFAULT_EDITOR_PREFS);
  }
}

export const editorPrefsStore = new EditorPrefsStore();
