import { useEffect } from 'react';
import { tabStore } from '../stores/tabStore';
import { vaultStore } from '../stores/vaultStore';
import { historyStore } from '../stores/historyStore';
import { debugStore } from '../stores/debugStore';
import { toast } from '../stores/toastStore';

import type { KnitShortcutsProps } from '../types';

export function useKnitShortcuts({
  setIsQuickSwitcherOpen,
  setIsCommandPaletteOpen,
  setIsZenMode,
  handleOpenDailyNote,
  handlePackageContext,
  handleSaveActiveNote,
  handleNewNote,
  handleOpenGlobalAgenda,
  handleOpenGlobalSearch,
}: KnitShortcutsProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.ctrlKey || e.metaKey;
      const focusedGroup: 1 | 2 = tabStore.activeGroupId === 2 && tabStore.isSplit ? 2 : 1;
      const focusedTab = focusedGroup === 2 ? tabStore.splitTab : tabStore.activeTab;

      // Quick Switcher (Ctrl+O)
      if (isMod && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setIsQuickSwitcherOpen(true);
        return;
      }

      // Sélecteur de coffres (Ctrl+Shift+O) — style Obsidian
      if (isMod && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('knit-open-vault-switcher'));
        return;
      }

      // Command Palette (Ctrl+P)
      if (isMod && !e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
        return;
      }

      // Recherche globale dans tout le coffre (Ctrl+Shift+F)
      if (isMod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleOpenGlobalSearch?.();
        return;
      }

      // Mode Lecture / Zen (Ctrl+Shift+L - US B-055)
      if (isMod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setIsZenMode((z) => {
          const next = !z;
          toast.info(
            next
              ? 'Mode lecture activé — édition désactivée, liens au clic simple (Ctrl+Shift+L pour quitter)'
              : 'Mode lecture désactivé'
          );
          return next;
        });
        return;
      }

      // Échap quitte le mode lecture (hors champs de saisie et hors modales ouvertes)
      if (e.key === 'Escape' && !isMod) {
        if (document.querySelector('[role="dialog"]')) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
          return;
        }
        setIsZenMode((z) => {
          if (!z) return z;
          toast.info('Mode lecture désactivé');
          return false;
        });
      }

      // Agenda Global (Ctrl+Shift+A) — modale, pas un onglet
      if (isMod && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        handleOpenGlobalAgenda?.();
        return;
      }

      // Split View (Ctrl+\ - US B-030b)
      if (isMod && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault();
        tabStore.toggleSplit();
        return;
      }

      // Bascule universelle Source </> ↔ Rendu (Ctrl+E - US B-030d)
      if (isMod && !e.shiftKey && e.key.toLowerCase() === 'e') {
        if (focusedTab?.docType === 'image') return;
        e.preventDefault();
        tabStore.toggleViewMode(focusedTab?.id, focusedGroup);
        return;
      }

      // Mode Debug Global (Ctrl+Alt+D ou Cmd+Option+D)
      if (isMod && e.altKey && (e.key.toLowerCase() === 'd' || e.code === 'KeyD')) {
        e.preventDefault();
        e.stopPropagation();
        const next = debugStore.toggle();
        toast.info(
          next ? 'Mode Debug Global activé' : 'Mode Debug désactivé',
          'Inspecteur Knit (Ctrl+Alt+D)'
        );
        return;
      }

      // Note quotidienne (Ctrl+Shift+J ou Alt+D - US B-053)
      if ((isMod && e.shiftKey && e.key.toLowerCase() === 'j') || (!isMod && e.altKey && e.key.toLowerCase() === 'd')) {
        e.preventDefault();
        handleOpenDailyNote();
        return;
      }

      // Packager IA (Ctrl+Shift+C - US B-045)
      if (isMod && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handlePackageContext();
        return;
      }

      // Raccourci Kanban rapide (Ctrl+Shift+K)
      if (isMod && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (focusedTab && focusedTab.docType !== 'image') {
          const nextType = focusedTab.docType === 'kanban' ? 'note' : 'kanban';
          vaultStore.convertDocumentType(focusedTab.path, nextType);
        }
        return;
      }

      if (isMod && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveActiveNote();
      } else if (isMod && !e.shiftKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (focusedTab) {
          tabStore.closeTab(focusedTab.id, focusedGroup);
        }
      } else if (isMod && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        tabStore.reopenLastClosed((p) => vaultStore.readFile(p));
      } else if (isMod && e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
          tabStore.prevTab(focusedGroup);
        } else {
          tabStore.nextTab(focusedGroup);
        }
      } else if (isMod && !e.shiftKey && (e.key.toLowerCase() === 'n' || e.key.toLowerCase() === 't')) {
        e.preventDefault();
        handleNewNote();
      } else if (isMod && !e.shiftKey && e.key.toLowerCase() === 'z') {
        // Annulation globale (Ctrl+Z) hors des champs texte/éditeur
        const activeEl = document.activeElement;
        const isTextInput =
          activeEl?.closest('.cm-editor') ||
          ['INPUT', 'TEXTAREA'].includes(activeEl?.tagName || '');

        if (!isTextInput && historyStore.canUndo()) {
          e.preventDefault();
          historyStore.undo();
        }
      } else if (isMod && !e.shiftKey && e.key.toLowerCase() === 'f') {
        // Si le focus n'est pas dans l'éditeur, on donne le focus à l'éditeur CodeMirror
        const editorDom = document.querySelector('.cm-content') as HTMLElement | null;
        if (editorDom && document.activeElement !== editorDom) {
          editorDom.focus();
        }
      } else if (isMod && !e.shiftKey && e.key.toLowerCase() === 'h') {
        const editorDom = document.querySelector('.cm-content') as HTMLElement | null;
        if (editorDom && document.activeElement !== editorDom) {
          editorDom.focus();
        }
      } else if (isMod && e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        const index = parseInt(e.key, 10) - 1;
        tabStore.goToTab(index, focusedGroup);
      } else if (isMod && e.key === '9') {
        e.preventDefault();
        const list = focusedGroup === 2 ? tabStore.group2Tabs : tabStore.tabs;
        tabStore.goToTab(list.length - 1, focusedGroup);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [
    setIsQuickSwitcherOpen,
    setIsCommandPaletteOpen,
    setIsZenMode,
    handleOpenDailyNote,
    handlePackageContext,
    handleSaveActiveNote,
    handleNewNote,
    handleOpenGlobalAgenda,
    handleOpenGlobalSearch,
  ]);
}
