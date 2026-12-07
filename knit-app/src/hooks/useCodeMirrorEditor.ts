import { useEffect, useRef } from 'react';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLineGutter,
  highlightSpecialChars,
  drawSelection,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { search, searchKeymap } from '@codemirror/search';
import {
  syntaxHighlighting,
  foldGutter,
  foldKeymap,
} from '@codemirror/language';
import { yCollab, ySyncAnnotation } from 'y-codemirror.next';
import { crdtManager } from '../crdt';
import { vaultStore } from '../stores/vaultStore';
import { toast } from '../stores/toastStore';
import { tabStore } from '../stores/tabStore';
import { debugStore } from '../stores/debugStore';
import { editorPrefsStore } from '../stores/editorPrefsStore';
import { editorStatusStore } from '../stores/editorStatusStore';
import { createKnitAutocompletion } from '../components/Editor/autocomplete';
import { createMermaidInlinePlugin } from '../components/Editor/mermaidExtension';
import { createLivePreviewPlugin } from '../components/Editor/livePreviewExtension';
import { livePreviewVisualLockFacet } from '../utils/livePreviewVisualLock';
import {
  createAutoWrapKeymap,
  createTableNavKeymap,
} from '../components/Editor/smartUxExtension';
import { createTableHelperExtension } from '../components/Editor/tableHelperExtension';
import {
  createLivePreviewDebugExtension,
  livePreviewDebugCompartment,
} from '../components/Editor/livePreviewDebugExtension';
import {
  getFlatFiles,
  findLinkAtCoords,
  packageContextForAI,
  shouldNavigateOnLinkClick,
} from '../utils';
import {
  createKnitEditorTheme,
  knitHighlightStyle,
  knitPhrases,
  createCustomEditorKeymap,
} from '../components/Editor/editorTheme';
import type { MutableRefObject } from 'react';
import type { UseCodeMirrorEditorParams } from '../types';

/** Handlers clic liens — Ctrl/Cmd ou mode lecture (clic simple). */
function createModClickLinkHandlers(
  handleNavigateLinkRef: MutableRefObject<(target: string, view?: EditorView) => void | Promise<void>>
) {
  const tryNavigate = (event: MouseEvent, view: EditorView): boolean => {
    if (!shouldNavigateOnLinkClick(event)) return false;
    const targetEl = (event.target as HTMLElement | null)?.closest(
      '[data-target]'
    ) as HTMLElement | null;
    const link =
      targetEl?.getAttribute('data-target') ||
      findLinkAtCoords(event.clientX, event.clientY, view);
    if (!link) return false;
    event.preventDefault();
    event.stopPropagation();
    void handleNavigateLinkRef.current(link, view);
    return true;
  };
  return {
    mousedown: (event: MouseEvent, view: EditorView) => tryNavigate(event, view),
    click: (event: MouseEvent, view: EditorView) => tryNavigate(event, view),
  };
}

/**
 * Bootstrap CodeMirror 6 : extensions, CRDT yCollab (page), Smart Paste, auto-save 250ms.
 * Variante `preview` : Live Preview lecture seule, sans Yjs ni autosave.
 */
export function useCodeMirrorEditor({
  editorRef,
  viewRef,
  path,
  viewMode,
  editorVariant = 'page',
  readOnly = false,
  isFullWidth,
  initialContentRef,
  onSaveRef,
  onChangeRef,
  saveTimerRef,
  knownTagsRef,
  isDebugActiveRef,
  handleNavigateLinkRef,
  showHoverPreviewRef,
  hideHoverPreviewRef,
  isPreviewPinnedRef,
}: UseCodeMirrorEditorParams): void {
  const isHoverPreview = editorVariant === 'preview';
  const widthCompartmentRef = useRef(new Compartment());
  const readOnlyCompartmentRef = useRef(new Compartment());
  const lineNumbersCompartmentRef = useRef(new Compartment());
  const spellcheckCompartmentRef = useRef(new Compartment());
  const isFullWidthRef = useRef(isFullWidth);
  const readOnlyRef = useRef(readOnly);

  useEffect(() => {
    if (isHoverPreview) return;
    return editorPrefsStore.subscribe(() => {
      const view = viewRef.current;
      if (!view) return;
      const p = editorPrefsStore.prefs;
      view.dispatch({
        effects: [
          lineNumbersCompartmentRef.current.reconfigure(p.showLineNumbers ? lineNumbers() : []),
          spellcheckCompartmentRef.current.reconfigure(
            EditorView.contentAttributes.of({ spellcheck: p.spellcheck ? 'true' : 'false' })
          ),
        ],
      });
    });
  }, [isHoverPreview, viewRef]);

  useEffect(() => {
    isFullWidthRef.current = isFullWidth;
    if (isHoverPreview || !viewRef.current) return;
    viewRef.current.dispatch({
      effects: widthCompartmentRef.current.reconfigure(createKnitEditorTheme(isFullWidth)),
    });
  }, [isFullWidth, isHoverPreview, viewRef]);

  useEffect(() => {
    readOnlyRef.current = readOnly;
    if (isHoverPreview || !viewRef.current) return;
    viewRef.current.dispatch({
      effects: readOnlyCompartmentRef.current.reconfigure(
        readOnly
          ? [
              EditorState.readOnly.of(true),
              EditorView.editable.of(false),
              livePreviewVisualLockFacet.of(true),
            ]
          : []
      ),
    });
  }, [readOnly, isHoverPreview, viewRef]);

  useEffect(() => {
    if (!editorRef.current) return;

    const extensions: Extension[] = [];

    const modClickHandlers = createModClickLinkHandlers(handleNavigateLinkRef);

    if (isHoverPreview) {
      // Aperçu hover : Live Preview lecture visuelle verrouillée (pas de bascule source),
      // readOnly, zéro CRDT. Liens au clic simple ; boutons (copier…) restent actifs.
      extensions.push(
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        livePreviewVisualLockFacet.of(true),
        highlightSpecialChars(),
        drawSelection(),
        EditorView.lineWrapping,
        syntaxHighlighting(knitHighlightStyle, { fallback: true }),
        markdown(),
        knitPhrases,
        createKnitEditorTheme(true),
        createMermaidInlinePlugin(),
        createLivePreviewPlugin(),
        EditorView.domEventHandlers(modClickHandlers)
      );
    } else {
      const ytext = crdtManager.initDocument(path, initialContentRef.current);
      const awareness = crdtManager.getAwareness(path);

      const customKeymap = createCustomEditorKeymap({
        onSave: () => {
          if (onSaveRef.current) {
            onSaveRef.current();
          }
        },
        onToggleViewMode: () => {
          tabStore.toggleViewMode();
        },
        onPackageAI: () => {
          packageContextForAI(path, viewRef.current?.state.doc.toString() || '');
        },
      });

      extensions.push(
        lineNumbersCompartmentRef.current.of(editorPrefsStore.prefs.showLineNumbers ? lineNumbers() : []),
        spellcheckCompartmentRef.current.of(
          EditorView.contentAttributes.of({
            spellcheck: editorPrefsStore.prefs.spellcheck ? 'true' : 'false',
          })
        ),
        foldGutter(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        EditorView.lineWrapping,
        syntaxHighlighting(knitHighlightStyle, { fallback: true }),
        markdown(),
        knitPhrases,
        search({ top: true }),
        customKeymap,
        createAutoWrapKeymap(),
        createTableNavKeymap(),
        createTableHelperExtension(),
        keymap.of([...foldKeymap, ...searchKeymap, ...historyKeymap, ...defaultKeymap]),
        widthCompartmentRef.current.of(createKnitEditorTheme(isFullWidthRef.current)),
        readOnlyCompartmentRef.current.of(
          readOnlyRef.current
            ? [
                EditorState.readOnly.of(true),
                EditorView.editable.of(false),
                livePreviewVisualLockFacet.of(true),
              ]
            : []
        ),
        livePreviewDebugCompartment.of(
          isDebugActiveRef.current && viewMode === 'visual'
            ? createLivePreviewDebugExtension(() => debugStore.toggle())
            : []
        ),
        createKnitAutocompletion({
          getFiles: () => getFlatFiles(vaultStore.files),
          getTags: () => knownTagsRef.current,
          currentPath: path,
          getContent: () => viewRef.current?.state.doc.toString() || '',
        }),
        yCollab(ytext, awareness)
      );

      if (viewMode === 'visual') {
        extensions.push(createMermaidInlinePlugin());
        extensions.push(createLivePreviewPlugin());
      }

      extensions.push(
        EditorView.domEventHandlers({
          ...modClickHandlers,
          mousemove: (event, view) => {
            if (isPreviewPinnedRef.current) return;

            const targetEl = (event.target as HTMLElement | null)?.closest(
              '[data-target]'
            ) as HTMLElement | null;
            if (targetEl) {
              const link = targetEl.getAttribute('data-target');
              if (link) {
                showHoverPreviewRef.current(link, event.clientX, event.clientY);
                return;
              }
            }

            if ((event.target as HTMLElement | null)?.closest('.knit-rendered-table-card')) {
              hideHoverPreviewRef.current();
              return;
            }

            const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
            if (pos !== null) {
              const link = findLinkAtCoords(event.clientX, event.clientY, view);
              if (link) {
                showHoverPreviewRef.current(link, event.clientX, event.clientY);
                return;
              }
            }
            hideHoverPreviewRef.current();
          },
          paste: (event, view) => {
            if (view.state.readOnly) return false;
            const sel = view.state.selection.main;
            const clipboardText = event.clipboardData?.getData('text/plain');

            if (clipboardText && !sel.empty) {
              const cleanUrl = clipboardText.trim();
              if (/^https?:\/\/[^\s]+$/.test(cleanUrl)) {
                event.preventDefault();
                const selectedText = view.state.sliceDoc(sel.from, sel.to);
                const mdLink = `[${selectedText}](${cleanUrl})`;
                view.dispatch({
                  changes: { from: sel.from, to: sel.to, insert: mdLink },
                  selection: { anchor: sel.from + mdLink.length },
                });
                toast.success('Smart Paste', `Lien appliqué sur "${selectedText}"`);
                return true;
              }
            }

            const items = event.clipboardData?.items;
            if (items) {
              for (let i = 0; i < items.length; i++) {
                const item = items[i];
                if (item.type.startsWith('image/')) {
                  event.preventDefault();
                  const file = item.getAsFile();
                  if (!file) continue;

                  const reader = new FileReader();
                  reader.onload = async () => {
                    try {
                      const base64 = reader.result as string;
                      const hint =
                        file.name && file.name !== 'image.png'
                          ? file.name
                          : `paste-${Date.now()}.png`;
                      const assetRelPath = await vaultStore.saveAsset(base64, hint);

                      const selectedText = sel.empty
                        ? ''
                        : view.state.sliceDoc(sel.from, sel.to);
                      const label = selectedText || file.name || 'Image';
                      const mdImg = `![${label}](${assetRelPath})`;

                      view.dispatch({
                        changes: { from: sel.from, to: sel.to, insert: mdImg },
                        selection: { anchor: sel.from + mdImg.length },
                      });
                      toast.success('Image enregistrée', `Ajoutée dans ${assetRelPath}`);
                    } catch (err: unknown) {
                      toast.error('Erreur collage image', String(err));
                    }
                  };
                  reader.readAsDataURL(file);
                  return true;
                }
              }
            }
            return false;
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged || update.selectionSet) {
            const head = update.state.selection.main.head;
            const lineObj = update.state.doc.lineAt(head);
            const col = head - lineObj.from + 1;
            const prev = editorStatusStore.getSnapshot();
            let words = prev.words;
            let chars = prev.chars;
            let readingMin = prev.readingMin;
            if (update.docChanged || prev.path !== path) {
              const txt = update.state.doc.toString();
              chars = txt.length;
              words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
              readingMin = Math.ceil(words / 200);
            }
            editorStatusStore.update({
              path,
              line: lineObj.number,
              col,
              words,
              chars,
              readingMin,
            });
          }

          if (!update.docChanged || update.state.readOnly) return;
          const isRemoteYjsSync = update.transactions.some(
            (tr) => tr.annotation(ySyncAnnotation) !== undefined
          );
          if (isRemoteYjsSync) {
            // Hydratation asynchrone CRDT depuis un document initialement vide :
            // placer le curseur après le frontmatter YAML pour afficher le widget Propriétés.
            if (
              update.startState.doc.length === 0 &&
              update.state.doc.length > 0 &&
              update.state.selection.main.head === 0
            ) {
              const hydrated = update.state.doc.toString();
              const fmMatch = hydrated.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
              if (fmMatch) {
                const targetAnchor = Math.min(hydrated.length, fmMatch[0].length);
                requestAnimationFrame(() => {
                  const cur = viewRef.current;
                  if (cur && cur.state.selection.main.head === 0 && targetAnchor <= cur.state.doc.length) {
                    cur.dispatch({ selection: { anchor: targetAnchor } });
                  }
                });
              }
            }
            return;
          }

          const newText = update.state.doc.toString();
          onChangeRef.current(newText);

          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
          }
          saveTimerRef.current = setTimeout(async () => {
            saveTimerRef.current = null;
            try {
              await vaultStore.writeFile(path, newText);
              tabStore.markClean(path);
            } catch (err) {
              console.warn('Erreur auto-sauvegarde 250ms :', err);
            }
          }, 250);
        })
      );
    }

    try {
      // IMPORTANT : avec yCollab(ytext), EditorState doit partir de ytext.toString() (et non initialContentRef)
      // pour éviter la désynchronisation / duplication de texte lors de l'hydratation asynchrone.
      let docText = initialContentRef.current;
      if (!isHoverPreview) {
        docText = crdtManager.getContent(path);
      }
      // Curseur hors frontmatter → widget propriétés LP (page et hover preview)
      let initialAnchor = 0;
      const fmMatch = docText.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
      if (fmMatch) {
        initialAnchor = Math.min(docText.length, fmMatch[0].length);
      }

      const state = EditorState.create({
        doc: docText,
        selection: { anchor: initialAnchor },
        extensions,
      });

      const view = new EditorView({
        state,
        parent: editorRef.current,
      });

      viewRef.current = view;

      if (!isHoverPreview) {
        const initHead = view.state.selection.main.head;
        const initLine = view.state.doc.lineAt(initHead);
        const initText = view.state.doc.toString();
        const words = initText.trim() ? initText.trim().split(/\s+/).length : 0;
        editorStatusStore.update({
          path,
          line: initLine.number,
          col: initHead - initLine.from + 1,
          words,
          chars: initText.length,
          readingMin: Math.ceil(words / 200),
        });
      }

      // Téléportation vers le curseur d'un pair (avatars sidebar B-035)
      const onTeleport = (ev: Event) => {
        const detail = (ev as CustomEvent<{ path: string; peerId: string }>).detail;
        if (!detail || detail.path !== path || !viewRef.current) return;
        const awareness = crdtManager.getAwareness(path);
        const states = awareness.getStates();
        for (const [, state] of states) {
          const user = state.user as { name?: string } | undefined;
          const peerMatch =
            (state as { peerId?: string }).peerId === detail.peerId ||
            user?.name === detail.peerId;
          // y-codemirror stocke cursor dans state.cursor / selection
          const cursor = (state as { cursor?: { anchor?: number; head?: number } }).cursor;
          const sel = (state as { anchor?: number; head?: number });
          const pos = cursor?.head ?? cursor?.anchor ?? sel.head ?? sel.anchor;
          if (typeof pos === 'number' && (peerMatch || states.size <= 2)) {
            const safe = Math.max(0, Math.min(pos, viewRef.current.state.doc.length));
            viewRef.current.dispatch({
              selection: { anchor: safe },
              effects: EditorView.scrollIntoView(safe, { y: 'center' }),
            });
            break;
          }
        }
      };
      window.addEventListener('knit-teleport-to-peer', onTeleport);
      (view as unknown as { __knitTeleport?: () => void }).__knitTeleport = () => {
        window.removeEventListener('knit-teleport-to-peer', onTeleport);
      };
    } catch (err) {
      console.error('Erreur montage CodeMirror EditorView :', err);
    }

    return () => {
      if (!isHoverPreview) {
        editorStatusStore.clearIfPath(path);
      }
      if (!isHoverPreview && saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        if (viewRef.current) {
          try {
            const curDoc = viewRef.current.state.doc.toString();
            void vaultStore
              .writeFile(path, curDoc)
              .then(() => {
                tabStore.markClean(path);
              })
              .catch(() => {});
          } catch {
            // Ignorer
          }
        }
      }
      if (viewRef.current) {
        try {
          const cleanup = (viewRef.current as unknown as { __knitTeleport?: () => void })
            .__knitTeleport;
          cleanup?.();
          viewRef.current.destroy();
        } catch {
          // Ignorer
        }
        viewRef.current = null;
      }
    };
  }, [
    path,
    viewMode,
    editorVariant,
    isHoverPreview,
    editorRef,
    viewRef,
    initialContentRef,
    onSaveRef,
    onChangeRef,
    saveTimerRef,
    knownTagsRef,
    isDebugActiveRef,
    handleNavigateLinkRef,
    showHoverPreviewRef,
    hideHoverPreviewRef,
    isPreviewPinnedRef,
  ]);
}
