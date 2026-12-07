/**
 * Store impératif pour dialogues modaux Knit (remplace window.prompt / window.confirm).
 */
export interface PromptDialogOptions {
  title: string;
  message?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export type ActiveDialog =
  | ({ kind: 'prompt'; resolve: (val: string | null) => void } & PromptDialogOptions)
  | ({ kind: 'confirm'; resolve: (ok: boolean) => void } & ConfirmDialogOptions);

type Listener = () => void;

class DialogStore {
  public current: ActiveDialog | null = null;
  private listeners: Set<Listener> = new Set();

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }

  public prompt(opts: PromptDialogOptions): Promise<string | null> {
    if (this.current) {
      if (this.current.kind === 'prompt') this.current.resolve(null);
      else this.current.resolve(false);
    }
    return new Promise((resolve) => {
      this.current = { kind: 'prompt', ...opts, resolve };
      this.notify();
    });
  }

  public confirm(opts: ConfirmDialogOptions): Promise<boolean> {
    if (this.current) {
      if (this.current.kind === 'prompt') this.current.resolve(null);
      else this.current.resolve(false);
    }
    return new Promise((resolve) => {
      this.current = { kind: 'confirm', ...opts, resolve };
      this.notify();
    });
  }

  public finishPrompt(value: string | null): void {
    const cur = this.current;
    this.current = null;
    this.notify();
    if (cur?.kind === 'prompt') cur.resolve(value);
  }

  public finishConfirm(ok: boolean): void {
    const cur = this.current;
    this.current = null;
    this.notify();
    if (cur?.kind === 'confirm') cur.resolve(ok);
  }
}

export const dialog = new DialogStore();
