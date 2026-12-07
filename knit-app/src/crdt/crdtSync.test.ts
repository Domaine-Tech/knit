/**
 * Tests de synchronisation bidirectionnelle CRDT Yjs, Split-View TabStore et FrontmatterIndex.
 * Exécution : npx tsx src/crdt/crdtSync.test.ts
 */
import * as Y from 'yjs';
import diff from 'fast-diff';
import { tabStore } from '../stores/tabStore';
import { frontmatterIndex } from '../stores/frontmatterIndex';
import type { VaultOps } from '../types';

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}

function applyDiffToYText(doc: Y.Doc, nextContent: string, origin: string): void {
  const ytext = doc.getText('codemirror');
  const currentText = ytext.toString();
  if (currentText === nextContent) return;
  const diffs = diff(currentText, nextContent);
  doc.transact(() => {
    let index = 0;
    for (const [op, text] of diffs) {
      if (op === diff.EQUAL) {
        index += text.length;
      } else if (op === diff.DELETE) {
        ytext.delete(index, text.length);
      } else if (op === diff.INSERT) {
        ytext.insert(index, text);
        index += text.length;
      }
    }
  }, origin);
}

function seedInitialContent(doc: Y.Doc, initialContent: string): void {
  const seedDoc = new Y.Doc();
  seedDoc.clientID = 0;
  try {
    seedDoc.getText('codemirror').insert(0, initialContent);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(seedDoc), 'init');
  } finally {
    seedDoc.destroy();
  }
}

// 1. Test anti-duplication initDocument + SyncStep1/SyncStep2 et convergence bidirectionnelle
{
  const docA = new Y.Doc();
  const docB = new Y.Doc();

  // Simulation init local déterministe avant SyncStep1
  seedInitialContent(docA, '# Titre\n\n- [ ] Tâche 1');
  seedInitialContent(docB, '# Titre\n\n- [ ] Tâche 1');

  // Reconnexion / édition hors ligne sur A (ex: vue Kanban) puis resync SyncStep1/SyncStep2
  applyDiffToYText(docA, '# Titre\n\n- [x] Tâche 1\n- [ ] Tâche 2', 'view-edit');

  const svB = Y.encodeStateVector(docB);
  const deltaFromA = Y.encodeStateAsUpdate(docA, svB);
  Y.applyUpdate(docB, deltaFromA, 'p2p');

  const svA = Y.encodeStateVector(docA);
  const deltaFromB = Y.encodeStateAsUpdate(docB, svA);
  Y.applyUpdate(docA, deltaFromB, 'p2p');

  const textA = docA.getText('codemirror').toString();
  const textB = docB.getText('codemirror').toString();
  assert(textA === textB, `Convergence échouée : "${textA}" !== "${textB}"`);
  assert(textA.includes('- [x] Tâche 1'), 'La modification vue Kanban doit être propagée');
  assert(!textA.includes('# Titre\n\n- [ ] Tâche 1# Titre'), 'Aucune duplication tolérée');

  docA.destroy();
  docB.destroy();
}

// 2. Test TabStore Split-View (tabs + group2Tabs) & renommage dossier parent
{
  tabStore.closeAllTabs();
  tabStore.openTab('docs/kanban.md', false, '## À faire\n- [ ] A', true, 'kanban', 1);
  tabStore.toggleSplit('docs/kanban.md');

  const synced = tabStore.syncContentFromExternal('docs/kanban.md', '## À faire\n- [x] A', {
    markClean: true,
  });
  assert(synced, 'syncContentFromExternal doit détecter le changement');
  assert(tabStore.tabs[0].content === '## À faire\n- [x] A', 'Groupe 1 doit être synchronisé');
  assert(tabStore.group2Tabs[0].content === '## À faire\n- [x] A', 'Groupe 2 doit être synchronisé');
  assert(!tabStore.tabs[0].isDirty && !tabStore.group2Tabs[0].isDirty, 'markClean doit nettoyer les deux groupes');

  tabStore.renameTab('docs', 'archive/docs');
  assert(tabStore.activeTabId === 'archive/docs/kanban.md', 'activeTabId doit suivre le renommage du dossier parent');
  assert(tabStore.activeGroup2TabId === 'archive/docs/kanban.md', 'activeGroup2TabId doit suivre le renommage du dossier parent');
  tabStore.closeAllTabs();
}

// 3. Test FrontmatterIndex : aucune dérive des compteurs de tags lors des sauvegardes répétées
{
  frontmatterIndex.clear();
  const mockOps: VaultOps = {
    currentVaultPath: null,
    files: [],
    isLoading: false,
    error: null,
    localContents: {
      'note.md': '---\ntags: [alpha, beta]\n---\nContenu #gamma',
    } as Record<string, string>,
    unlistenFns: [],
    mockTrash: {},
    notify: () => {},
    openVault: async () => {},
    reloadTree: async () => {},
    readFile: async (p: string) => mockOps.localContents[p] ?? '',
    writeFile: async () => {},
    createFile: async () => {},
    parseFrontmatter: async () => ({
      fields: {},
      ordered_keys: [],
      body: '',
      has_frontmatter: false,
    }),
    updateFrontmatter: async (c: string) => c,
    getAbsolutePath: (p = '') => p,
    getPinnedNotes: () => [],
    recoverTrash: async () => [],
  };

  await frontmatterIndex.upsert(mockOps, 'note.md', mockOps.localContents['note.md']);
  await frontmatterIndex.upsert(mockOps, 'note.md', mockOps.localContents['note.md']);
  await frontmatterIndex.upsert(mockOps, 'note.md', '---\ntags: [alpha]\n---\nContenu');

  const tags = frontmatterIndex.getSuggestData().tags;
  const alpha = tags.find((t) => t.tag === 'alpha');
  const beta = tags.find((t) => t.tag === 'beta');
  const gamma = tags.find((t) => t.tag === 'gamma');
  assert(alpha?.count === 1, `alpha count attendu=1, reçu=${alpha?.count}`);
  assert(!beta, `beta aurait dû être décrémenté/supprimé, reçu=${beta?.count}`);
  assert(!gamma, `gamma aurait dû être décrémenté/supprimé, reçu=${gamma?.count}`);
  frontmatterIndex.clear();
}

console.log('[crdtSync] OK — convergence Yjs, Split-View TabStore & FrontmatterIndex tags vérifiés');
