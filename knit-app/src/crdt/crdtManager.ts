/**
 * Moteur CRDT Yjs (documents, Awareness, snapshots).
 * Frontière : `networkStore` gère uniquement le transport IPC / Base64 (broadcast, sync steps) ;
 * toute mutation Y.Doc / Y.Text / Awareness passe par ce manager.
 */
import * as Y from 'yjs';
import diff from 'fast-diff';
import {
  Awareness,
  encodeAwarenessUpdate,
  applyAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness';
import { networkStore } from '../stores/networkStore';
import { vaultStore } from '../stores/vaultStore';
import { isDemoVaultPath } from '../stores/vaultRegistry';
import { tabStore } from '../stores/tabStore';
import { isTauriEnvironment, uint8ArrayToBase64, base64ToUint8Array } from '../utils';
import { invoke } from '@tauri-apps/api/core';

import type {
  DocSnapshot,
  AwarenessUserState,
  AwarenessChangeEvent,
  PeerIdentity,
} from '../types';

/** Le coffre démo n'a pas de dossier : aucun snapshot ni état CRDT sur disque. */
function diskVaultPath(): string | null {
  const vaultPath = vaultStore.vaultPath;
  if (!vaultPath || !isTauriEnvironment() || isDemoVaultPath(vaultPath)) return null;
  return vaultPath;
}

/** Plafond souple B-050 : max Y.Doc en mémoire (éviction LRU des docs sans abonné). */
export const CRDT_DOC_LRU_MAX = 20;

export class CRDTManager {
  private docs: Map<string, Y.Doc> = new Map();
  private awarenessMap: Map<string, Awareness> = new Map();
  private fileObservers: Map<string, Set<(content: string) => void>> = new Map();
  private opCounts: Map<string, number> = new Map();
  private diskFlushTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  /** Ordre d'accès LRU (plus récent en fin de liste). */
  private lruOrder: string[] = [];
  private initializedP2P: boolean = false;
  /** Chaîne d'écriture par fichier fermé, pour ne pas mélanger deux updates. */
  private closedChains: Map<string, Promise<void>> = new Map();

  constructor() {
    this.setupP2PListeners();
  }

  private setupP2PListeners() {
    if (this.initializedP2P) return;
    this.initializedP2P = true;

    // Réception des deltas Yjs standards depuis les pairs distants
    networkStore.onRemoteYjsUpdate((docId, update, _fromPeer) => {
      const doc = this.docs.get(docId);
      if (doc) {
        Y.applyUpdate(doc, update, 'p2p');
        return;
      }
      void this.persistClosedUpdate(docId, update);
    });
    networkStore.subscribe(() => this.syncLocalAwarenessUser());

    // Réception des requêtes de synchronisation (SyncStep1) après reconnexion ou déconnexion prolongée
    networkStore.onRemoteSyncRequest((docId, stateVector, fromPeer) => {
      const doc = this.docs.get(docId);
      if (doc) {
        // Calcul du delta différentiel exact pour combler les opérations manquées
        const diffUpdate = Y.encodeStateAsUpdate(doc, stateVector);
        if (diffUpdate.length > 0) {
          networkStore.sendSyncResponse(fromPeer, docId, diffUpdate);
        }
        return;
      }

      // Hydrater à la demande depuis le disque si le document n'est pas encore ouvert localement
      if (vaultStore.vaultPath) {
        void vaultStore
          .readFile(docId)
          .then((content) => {
            if (!vaultStore.vaultPath) return;
            if (!this.docs.has(docId)) {
              this.initDocument(docId, content);
            }
            const hydrated = this.docs.get(docId);
            if (!hydrated) return;
            const diffUpdate = Y.encodeStateAsUpdate(hydrated, stateVector);
            if (diffUpdate.length > 0) {
              void networkStore.sendSyncResponse(fromPeer, docId, diffUpdate);
            }
          })
          .catch(() => {});
      }
    });

    // Réception de la réponse de synchronisation (SyncStep2) pour convergence sans conflit
    networkStore.onRemoteSyncResponse((docId, update, _fromPeer) => {
      const doc = this.docs.get(docId);
      if (doc) {
        Y.applyUpdate(doc, update, 'p2p');
      }
    });

    // Réception des positions de curseurs et sélections collaboratives
    networkStore.onRemoteAwareness((docId, awarenessBytes, _fromPeer) => {
      const awareness = this.awarenessMap.get(docId);
      if (awareness) {
        applyAwarenessUpdate(awareness, awarenessBytes, 'p2p');
      }
    });

    // Rattrapage automatique de tous les documents actifs dès qu'un pair se (re)connecte
    networkStore.onPeerConnected(() => {
      this.resyncAllDocs();
    });

    // Nettoyage immédiat des curseurs fantômes lorsqu'un pair se déconnecte
    networkStore.onPeerDisconnected((peerId) => {
      this.removePeerAwareness(peerId);
    });

    // Mise à jour en direct de l'identité locale sur toutes les instances Awareness
    networkStore.onIdentityUpdated((identity) => {
      this.updateLocalIdentity(identity);
    });
  }

  private scheduleDiskFlush(path: string): void {
    const existing = this.diskFlushTimers.get(path);
    if (existing) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      this.diskFlushTimers.delete(path);
      if (!vaultStore.vaultPath) return;
      const doc = this.docs.get(path);
      if (!doc) return;
      const content = doc.getText('codemirror').toString();
      void vaultStore.writeFile(path, content).catch(() => {});
    }, 300);
    this.diskFlushTimers.set(path, timer);
  }

  /** Relance un SyncStep1 sur tous les Y.Doc en mémoire (reconnexion / nouveau pair). */
  public resyncAllDocs(): void {
    if (!networkStore.isNetworkActive) return;
    for (const [path, doc] of this.docs.entries()) {
      const stateVector = Y.encodeStateVector(doc);
      void networkStore.sendSyncRequest(path, stateVector);
    }
  }

  private touchLru(path: string): void {
    this.lruOrder = this.lruOrder.filter((p) => p !== path);
    this.lruOrder.push(path);
  }

  private protectedPaths(): Set<string> {
    const paths = new Set<string>();
    for (const t of [...tabStore.tabs, ...tabStore.group2Tabs]) {
      paths.add(t.path);
    }
    return paths;
  }

  /**
   * Évince les documents les moins récemment utilisés sans abonné ni onglet ouvert.
   * Plafond souple : si tous les docs sont protégés, on n'évince pas.
   */
  private evictLruIfNeeded(): void {
    const protectedPaths = this.protectedPaths();
    while (this.docs.size > CRDT_DOC_LRU_MAX) {
      const candidate = this.lruOrder.find((p) => {
        if (protectedPaths.has(p)) return false;
        const observers = this.fileObservers.get(p);
        return !observers || observers.size === 0;
      });
      if (!candidate) break;
      this.removeDoc(candidate);
    }
  }

  /** Nombre de Y.Doc actuellement en mémoire (tests / debug). */
  public getDocCount(): number {
    return this.docs.size;
  }

  /** Liste ordonnée LRU (tests). */
  public getLruOrder(): readonly string[] {
    return this.lruOrder;
  }

  public getDoc(path: string, opts?: { skipAutoSync?: boolean }): Y.Doc {
    let doc = this.docs.get(path);
    if (!doc) {
      this.evictLruIfNeeded();
      doc = new Y.Doc();
      this.docs.set(path, doc);
      const createdDoc = doc;

      // Brancher la diffusion automatique des modifications locales et persistance des deltas P2P
      createdDoc.on('update', (update: Uint8Array, origin: unknown) => {
        if (origin === 'p2p') {
          const nextContent = createdDoc.getText('codemirror').toString();
          tabStore.syncContentFromExternal(path, nextContent, { markClean: true });
          this.scheduleDiskFlush(path);
          return;
        }

        if (
          origin !== 'init' &&
          origin !== 'snapshot-load' &&
          origin !== 'crdt-state'
        ) {
          networkStore.broadcastYjsUpdate(path, update);

          // Compteur d'opérations pour déclencher un snapshot compacté toutes les 200 opérations
          const currentOps = (this.opCounts.get(path) || 0) + 1;
          this.opCounts.set(path, currentOps);
          if (currentOps % 200 === 0) {
            void this.createSnapshot(path, createdDoc);
          }
        }
      });

      // Si le réseau P2P est actif, demander un rattrapage de deltas (sauf si initDocument va le faire après insertion)
      if (!opts?.skipAutoSync && networkStore.isNetworkActive) {
        const stateVector = Y.encodeStateVector(doc);
        networkStore.sendSyncRequest(path, stateVector);
      }
    }
    this.touchLru(path);
    this.evictLruIfNeeded();
    return doc;
  }

  /** Liste les snapshots compactés d'un document (IPC `list_doc_snapshots`). */
  public async listDocSnapshots(path: string): Promise<DocSnapshot[]> {
    const vaultPath = diskVaultPath();
    if (!vaultPath) return [];
    try {
      return await invoke<DocSnapshot[]>('list_doc_snapshots', {
        vaultPath,
        docId: path,
      });
    } catch (err: unknown) {
      console.warn('Erreur list_doc_snapshots:', err);
      return [];
    }
  }

  /** Crée un snapshot manuel pour le document actif. */
  public async createManualSnapshot(path: string): Promise<void> {
    const doc = this.getDoc(path, { skipAutoSync: true });
    await this.createSnapshot(path, doc);
  }

  /**
   * Crée et persiste un snapshot compacté et signé cryptographiquement dans `.knit/snapshots/`
   */
  public async createSnapshot(path: string, doc: Y.Doc): Promise<void> {
    try {
      const stateVector = Y.encodeStateVector(doc);
      const snapshotBytes = Y.encodeStateAsUpdate(doc);

      const stateVectorBase64 = uint8ArrayToBase64(stateVector);
      const yjsSnapshotBase64 = uint8ArrayToBase64(snapshotBytes);

      const vaultPath = diskVaultPath();
      if (vaultPath) {
        await invoke<void>('save_doc_snapshot', {
          vaultPath,
          docId: path,
          stateVectorBase64,
          yjsSnapshotBase64,
        });
      }
    } catch (err: unknown) {
      console.warn('Erreur lors de la compaction du snapshot Yjs:', err);
    }
  }

  private applyLocalIdentityToAwareness(awareness: Awareness, identity: PeerIdentity): void {
    const localUser: AwarenessUserState = {
      peerId: identity.peer_id,
      name: identity.display_name,
      color: identity.color_hex,
      initials: identity.initials,
      colorIndex: identity.color_index,
    };
    awareness.setLocalStateField('user', localUser);
    awareness.setLocalStateField('peerId', identity.peer_id);
  }

  public updateLocalIdentity(identity: PeerIdentity): void {
    for (const awareness of this.awarenessMap.values()) {
      this.applyLocalIdentityToAwareness(awareness, identity);
    }
  }

  public removePeerAwareness(peerId: string): void {
    for (const awareness of this.awarenessMap.values()) {
      const toRemove: number[] = [];
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === awareness.clientID) return;
        const user = state?.user as AwarenessUserState | undefined;
        if (state?.peerId === peerId || user?.peerId === peerId) {
          toRemove.push(clientId);
        }
      });
      if (toRemove.length > 0) {
        removeAwarenessStates(awareness, toRemove, 'p2p');
      }
    }
  }

  public getAwareness(path: string): Awareness {
    let awareness = this.awarenessMap.get(path);
    if (!awareness) {
      const doc = this.getDoc(path);
      awareness = new Awareness(doc);
      this.awarenessMap.set(path, awareness);

      // Configurer l'utilisateur local dans l'awareness
      if (networkStore.localIdentity) {
        this.applyLocalIdentityToAwareness(awareness, networkStore.localIdentity);
      }

      // Diffuser les mouvements de curseur locaux aux pairs
      const createdAwareness = awareness;
      createdAwareness.on('update', ({ added, updated, removed }: AwarenessChangeEvent, origin: unknown) => {
        if (origin !== 'p2p') {
          const changedClients = added.concat(updated, removed);
          const update = encodeAwarenessUpdate(createdAwareness, changedClients);
          networkStore.broadcastAwareness(path, update);
        }
      });
    }
    return awareness;
  }

  public getYText(path: string): Y.Text {
    const doc = this.getDoc(path);
    return doc.getText('codemirror');
  }

  /** Décode un snapshot Yjs Base64 vers le texte `codemirror` (aperçu historique). */
  public textFromSnapshotBase64(yjsSnapshotBase64: string): string {
    const bytes = base64ToUint8Array(yjsSnapshotBase64);
    const doc = new Y.Doc();
    try {
      Y.applyUpdate(doc, bytes);
      return doc.getText('codemirror').toString();
    } finally {
      doc.destroy();
    }
  }

  /**
   * Restaure le contenu d'un document ouvert depuis un snapshot compacté.
   * Origine `snapshot-restore` : broadcast P2P conservé (hors p2p/init/snapshot-load).
   */
  public restoreDocFromSnapshot(path: string, yjsSnapshotBase64: string): void {
    const text = this.textFromSnapshotBase64(yjsSnapshotBase64);
    const doc = this.getDoc(path);
    const ytext = doc.getText('codemirror');
    doc.transact(() => {
      ytext.delete(0, ytext.length);
      if (text.length > 0) {
        ytext.insert(0, text);
      }
    }, 'snapshot-restore');
  }

  private seedInitialContent(doc: Y.Doc, initialContent: string): void {
    // ClientID deterministe (0) pour l'etat initial disque : rend SyncStep1/SyncStep2 idempotent entre pairs
    const seedDoc = new Y.Doc();
    seedDoc.clientID = 0;
    try {
      seedDoc.getText('codemirror').insert(0, initialContent);
      Y.applyUpdate(doc, Y.encodeStateAsUpdate(seedDoc), 'init');
    } finally {
      seedDoc.destroy();
    }
  }

  public initDocument(path: string, initialContent: string): Y.Text {
    const isNewDoc = !this.docs.has(path);
    const doc = this.getDoc(path, { skipAutoSync: true });
    const ytext = doc.getText('codemirror');
    if (ytext.length === 0) {
      if (!diskVaultPath()) {
        if (initialContent.length > 0) {
          this.seedInitialContent(doc, initialContent);
        }
        if (isNewDoc && networkStore.isNetworkActive) {
          void networkStore.sendSyncRequest(path, Y.encodeStateVector(doc));
        }
      } else {
        void this.hydrateDocument(path, doc, initialContent).then(() => {
          if (isNewDoc && networkStore.isNetworkActive) {
            void networkStore.sendSyncRequest(path, Y.encodeStateVector(doc));
          }
        });
      }
    } else if (isNewDoc && networkStore.isNetworkActive) {
      void networkStore.sendSyncRequest(path, Y.encodeStateVector(doc));
    }
    return ytext;
  }

  private syncLocalAwarenessUser(): void {
    const identity = networkStore.localIdentity;
    if (!identity) return;
    this.updateLocalIdentity(identity);
  }

  private persistClosedUpdate(docId: string, update: Uint8Array): Promise<void> {
    const previous = this.closedChains.get(docId) ?? Promise.resolve();
    const next = previous
      .then(async () => {
        const vaultPath = diskVaultPath();
        if (!vaultPath) return;
        const existing = await invoke<string | null>('load_crdt_state_cmd', {
          vaultPath,
          docId,
        });
        const tmp = new Y.Doc();
        try {
          if (existing) Y.applyUpdate(tmp, base64ToUint8Array(existing));
          Y.applyUpdate(tmp, update);
          const full = Y.encodeStateAsUpdate(tmp);
          await invoke<void>('store_crdt_state', {
            vaultPath,
            docId,
            stateBase64: uint8ArrayToBase64(full),
          });
        } finally {
          tmp.destroy();
        }
      })
      .catch((err: unknown) => {
        console.warn('Persistance CRDT fichier fermé:', err);
      });
    this.closedChains.set(docId, next);
    return next;
  }

  private async hydrateDocument(path: string, doc: Y.Doc, initialContent: string): Promise<void> {
    const ytext = doc.getText('codemirror');
    const vaultPath = diskVaultPath();
    if (vaultPath) {
      try {
        const stored = await invoke<string | null>('load_crdt_state_cmd', {
          vaultPath,
          docId: path,
        });
        if (stored && ytext.length === 0) {
          Y.applyUpdate(doc, base64ToUint8Array(stored), 'crdt-state');
          return;
        }
      } catch (err: unknown) {
        console.warn('Rejeu crdt-state:', err);
      }
      try {
        const snapshot = await invoke<DocSnapshot | null>('load_latest_doc_snapshot', {
          vaultPath,
          docId: path,
        });
        if (snapshot?.yjs_snapshot_base64 && ytext.length === 0) {
          Y.applyUpdate(doc, base64ToUint8Array(snapshot.yjs_snapshot_base64), 'snapshot-load');
          return;
        }
      } catch {
        /* snapshot absent */
      }
    }
    if (ytext.length === 0 && initialContent.length > 0) {
      this.seedInitialContent(doc, initialContent);
    }
  }

  public getContent(path: string): string {
    const doc = this.docs.get(path);
    if (!doc) return '';
    return doc.getText('codemirror').toString();
  }

  /**
   * Applique une modification locale provenant d'une vue non-éditeur (Kanban, Table, Canvas, Agenda, Slides)
   * ou du File Watcher en diff granulaire Yjs, assurant la diffusion P2P bidirectionnelle.
   */
  public applyLocalContent(
    path: string,
    newContent: string,
    origin: 'view-edit' | 'external-fs' = 'view-edit'
  ): boolean {
    let doc = this.docs.get(path);
    if (!doc) {
      if (origin === 'external-fs') return false;
      const prev = vaultStore.getCachedContent(path) ?? '';
      if (prev.length > 0 && prev !== newContent) {
        this.initDocument(path, prev);
      } else {
        this.getDoc(path);
      }
      doc = this.docs.get(path);
      if (!doc) return false;
    }

    const ytext = doc.getText('codemirror');
    const currentText = ytext.toString();

    if (currentText === newContent) {
      return false;
    }

    const diffs = diff(currentText, newContent);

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

    return true;
  }

  /**
   * Applique une modification externe (provenant du File Watcher / Agent IA)
   * sous forme de diff granulaire dans la transaction Yjs pour préserver le curseur de l'utilisateur.
   */
  public applyExternalContent(path: string, newContent: string): boolean {
    return this.applyLocalContent(path, newContent, 'external-fs');
  }

  public subscribe(path: string, listener: (content: string) => void): () => void {
    let set = this.fileObservers.get(path);
    if (!set) {
      set = new Set();
      this.fileObservers.set(path, set);
    }
    set.add(listener);

    const doc = this.getDoc(path);
    const ytext = doc.getText('codemirror');
    const observer = () => {
      listener(ytext.toString());
    };
    ytext.observe(observer);

    return () => {
      set.delete(listener);
      ytext.unobserve(observer);
    };
  }

  public removeDoc(path: string) {
    const timer = this.diskFlushTimers.get(path);
    if (timer) {
      clearTimeout(timer);
      this.diskFlushTimers.delete(path);
    }
    const doc = this.docs.get(path);
    if (doc) {
      doc.destroy();
      this.docs.delete(path);
    }
    const awareness = this.awarenessMap.get(path);
    if (awareness) {
      awareness.destroy();
      this.awarenessMap.delete(path);
    }
    this.fileObservers.delete(path);
    this.opCounts.delete(path);
    this.lruOrder = this.lruOrder.filter((p) => p !== path);
  }

  /** Purge complète lors d'une fermeture ou bascule de coffre (zéro fuite inter-coffres). */
  public clearAll() {
    for (const timer of this.diskFlushTimers.values()) {
      clearTimeout(timer);
    }
    this.diskFlushTimers.clear();
    for (const doc of this.docs.values()) {
      doc.destroy();
    }
    this.docs.clear();
    for (const awareness of this.awarenessMap.values()) {
      awareness.destroy();
    }
    this.awarenessMap.clear();
    this.fileObservers.clear();
    this.opCounts.clear();
    this.closedChains.clear();
    this.lruOrder = [];
  }
}

export const crdtManager = new CRDTManager();
