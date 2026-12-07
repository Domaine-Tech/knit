import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, type DecorationSet } from '@codemirror/view';
import { buildLivePreviewDecorations, type ViewportLineWindow } from './livePreview/buildDecorations';
import { vaultStore } from '../../stores/vaultStore';

/** Force le recalcul des widgets knit-* quand l'index Frontmatter change */
export const refreshDynamicBlocksEffect = StateEffect.define<null>();

/** Fenêtre de lignes visibles dans le viewport pour les longs documents (> 250 lignes) */
export const setViewportLinesEffect = StateEffect.define<ViewportLineWindow>();

function viewportWindowChangedEnough(
  prev: ViewportLineWindow | null,
  next: ViewportLineWindow
): boolean {
  if (!prev) return true;
  return (
    Math.abs(prev.fromLine - next.fromLine) > 25 ||
    Math.abs(prev.toLine - next.toLine) > 25
  );
}

export function createLivePreviewPlugin(): Extension {
  const viewportField = StateField.define<ViewportLineWindow | null>({
    create(state) {
      return { fromLine: 1, toLine: Math.min(state.doc.lines, 140) };
    },
    update(value, tr) {
      for (const e of tr.effects) {
        if (e.is(setViewportLinesEffect)) {
          return e.value;
        }
      }
      return value;
    },
  });

  const field = StateField.define<DecorationSet>({
    create(state) {
      return buildLivePreviewDecorations(state, state.field(viewportField, false) ?? null);
    },
    update(decorations, tr) {
      const needsRebuild =
        tr.docChanged ||
        tr.selection ||
        tr.effects.some((e) => e.is(refreshDynamicBlocksEffect) || e.is(setViewportLinesEffect));
      if (needsRebuild) {
        const win = tr.state.field(viewportField, false) ?? null;
        return buildLivePreviewDecorations(tr.state, win);
      }
      return decorations.map(tr.changes);
    },
    provide: (f) => EditorView.decorations.from(f),
  });

  const measureListener = EditorView.updateListener.of((update) => {
    if (update.docChanged || update.geometryChanged) {
      update.view.requestMeasure();
    }
    if (
      (update.viewportChanged || update.geometryChanged || update.docChanged) &&
      update.state.doc.lines > 250
    ) {
      const vp = update.view.viewport;
      const fromLine = update.state.doc.lineAt(Math.min(vp.from, update.state.doc.length)).number;
      const toLine = update.state.doc.lineAt(Math.min(vp.to, update.state.doc.length)).number;
      const prev = update.state.field(viewportField, false) ?? null;
      const next = { fromLine, toLine };
      if (viewportWindowChangedEnough(prev, next)) {
        requestAnimationFrame(() => {
          update.view.dispatch({ effects: setViewportLinesEffect.of(next) });
        });
      }
    }
  });

  const indexSync = ViewPlugin.fromClass(
    class {
      private unsub: () => void;

      constructor(view: EditorView) {
        this.unsub = vaultStore.subscribeFrontmatterIndex(() => {
          // Préserver le scroll : le rebuild des widgets ne doit pas « téléporter »
          const scrollTop = view.scrollDOM.scrollTop;
          view.dispatch({ effects: refreshDynamicBlocksEffect.of(null) });
          requestAnimationFrame(() => {
            view.scrollDOM.scrollTop = scrollTop;
          });
        });
      }

      destroy() {
        this.unsub();
      }
    }
  );

  return [viewportField, field, measureListener, indexSync];
}
