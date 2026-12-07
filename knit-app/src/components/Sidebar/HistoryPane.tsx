import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import diff from 'fast-diff';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { contextMenu } from '../../stores/contextMenuStore';
import { crdtManager } from '../../crdt';
import { tabStore } from '../../stores/tabStore';
import { toast } from '../../stores/toastStore';
import { dialog } from '../../stores/dialogStore';
import type { DocSnapshot } from '../../types';

export const HistoryPane: React.FC = () => {
  const [path, setPath] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<DocSnapshot[]>([]);
  const [selected, setSelected] = useState<DocSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const lastPathRef = useRef<string | null | undefined>(undefined);

  const getActiveDocPath = () => {
    const active =
      tabStore.activeGroupId === 2 && tabStore.isSplit
        ? tabStore.group2Tabs.find((t) => t.id === tabStore.activeGroup2TabId)
        : tabStore.tabs.find((t) => t.id === tabStore.activeTabId);
    return active?.path ?? null;
  };

  const refresh = useCallback(async () => {
    const docPath = getActiveDocPath();
    lastPathRef.current = docPath;
    setPath(docPath);
    if (!docPath) {
      setSnapshots([]);
      setSelected(null);
      return;
    }
    setLoading(true);
    try {
      const list = await crdtManager.listDocSnapshots(docPath);
      setSnapshots(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return tabStore.subscribe(() => {
      const docPath = getActiveDocPath();
      if (docPath !== lastPathRef.current) {
        void refresh();
      }
    });
  }, [refresh]);

  const currentText = useMemo(() => {
    if (!path) return '';
    try {
      return crdtManager.getYText(path).toString();
    } catch {
      return '';
    }
  }, [path]);

  const selectedText = useMemo(() => {
    if (!selected?.yjs_snapshot_base64) return '';
    try {
      return crdtManager.textFromSnapshotBase64(selected.yjs_snapshot_base64);
    } catch {
      return '';
    }
  }, [selected]);

  const diffParts = useMemo(() => {
    if (!selected) return [];
    return diff(selectedText, currentText);
  }, [selected, selectedText, currentText]);

  const restore = async (snap: DocSnapshot) => {
    if (!path || !snap.yjs_snapshot_base64) return;
    const confirmed = await dialog.confirm({
      title: 'Restaurer cette version',
      message: `Remplacer le contenu actuel de « ${path} » par le snapshot ${snap.snapshot_id.slice(0, 12)}… ?`,
      confirmLabel: 'Restaurer',
      danger: true,
    });
    if (!confirmed) return;
    try {
      crdtManager.restoreDocFromSnapshot(path, snap.yjs_snapshot_base64);
      toast.success('Version restaurée', snap.snapshot_id);
      await refresh();
    } catch (e: unknown) {
      toast.error(String(e));
    }
  };

  const handleManualSnapshot = async () => {
    if (!path) return;
    try {
      await crdtManager.createManualSnapshot(path);
      toast.success('Snapshot créé', path);
      await refresh();
    } catch (e: unknown) {
      toast.error(String(e));
    }
  };

  const diffLines = useMemo(() => {
    const out: { kind: -1 | 0 | 1; lineNum: number; text: string }[] = [];
    let lineNo = 1;
    for (const [kind, chunk] of diffParts) {
      const split = chunk.split('\n');
      for (let i = 0; i < split.length; i++) {
        const line = split[i];
        if (i === split.length - 1 && line === '' && split.length > 1) continue;
        out.push({ kind: kind as -1 | 0 | 1, lineNum: lineNo, text: line });
        if (kind !== -1) lineNo++;
      }
    }
    return out;
  }, [diffParts]);

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
      onContextMenu={(e) => {
        e.preventDefault();
        contextMenu.show(e, [
          {
            id: 'refresh',
            label: 'Actualiser l’historique',
            icon: 'sync',
            onClick: () => void refresh(),
          },
        ]);
      }}
    >
      <div
        style={{
          padding: '8px 10px',
          borderBottom: '1px solid var(--knit-border)',
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span>Historique</span>
          {path && (
            <button
              type="button"
              className="knit-btn"
              onClick={() => void handleManualSnapshot()}
              data-tooltip="Créer un snapshot maintenant"
              style={{ height: 22, padding: '0 8px', fontSize: 11 }}
            >
              + Snapshot
            </button>
          )}
        </div>
        {path && (
          <div
            style={{
              fontWeight: 400,
              fontSize: 11,
              color: 'var(--knit-text-muted)',
              marginTop: 2,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {path}
          </div>
        )}
      </div>
      <div style={{ flex: '0 0 40%', overflow: 'auto', borderBottom: '1px solid var(--knit-border)' }}>
        {!path && (
          <div style={{ padding: 12, fontSize: 12, color: 'var(--knit-text-muted)' }}>
            Ouvrez une note pour voir ses snapshots.
          </div>
        )}
        {loading && (
          <div style={{ padding: 12, fontSize: 12, color: 'var(--knit-text-muted)' }}>
            Chargement…
          </div>
        )}
        {!loading && path && snapshots.length === 0 && (
          <div style={{ padding: 12, fontSize: 12, color: 'var(--knit-text-muted)' }}>
            Aucun snapshot compacté pour ce document.
          </div>
        )}
        {snapshots.map((snap) => (
          <div
            key={snap.snapshot_id}
            onClick={() => setSelected(snap)}
            onMouseDown={(e) => {
              if (e.button === 1) e.preventDefault();
            }}
            onAuxClick={(e) => {
              if (e.button === 1) {
                e.preventDefault();
                void restore(snap);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              contextMenu.show(e, [
                {
                  id: 'restore',
                  label: 'Restaurer cette version',
                  icon: 'download',
                  onClick: () => void restore(snap),
                },
                {
                  id: 'copy-id',
                  label: 'Copier l’identifiant',
                  icon: 'copy',
                  onClick: () => void navigator.clipboard.writeText(snap.snapshot_id),
                },
              ]);
            }}
            style={{
              padding: '8px 10px',
              cursor: 'pointer',
              background:
                selected?.snapshot_id === snap.snapshot_id
                  ? 'var(--knit-surface-hover)'
                  : 'transparent',
              fontSize: 12,
              borderBottom: '1px solid var(--knit-border)',
            }}
            data-tooltip="Clic molette : restaurer"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <DuotoneIcon name="sync" size={12} />
              <strong>{snap.snapshot_id.slice(0, 12)}…</strong>
            </div>
            <div style={{ color: 'var(--knit-text-muted)', fontSize: 11 }}>
              {new Date(snap.created_at_sec * 1000).toLocaleString('fr-FR')}
            </div>
          </div>
        ))}
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: 10, fontSize: 11, fontFamily: 'var(--knit-font-mono)' }}>
        {selected ? (
          <>
            <button
              type="button"
              className="knit-btn knit-btn-primary"
              style={{ marginBottom: 8 }}
              onClick={() => void restore(selected)}
            >
              Restaurer cette version
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {diffLines.map((row, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: '1px 4px',
                    borderRadius: 2,
                    background:
                      row.kind === 1
                        ? 'hsla(140, 50%, 40%, 0.2)'
                        : row.kind === -1
                          ? 'hsla(0, 60%, 45%, 0.18)'
                          : 'transparent',
                    textDecoration: row.kind === -1 ? 'line-through' : 'none',
                  }}
                >
                  <span style={{ color: 'var(--knit-text-muted)', minWidth: 26, textAlign: 'right', userSelect: 'none' }}>
                    {row.lineNum}
                  </span>
                  <span style={{ width: 10, userSelect: 'none', opacity: 0.75 }}>
                    {row.kind === 1 ? '+' : row.kind === -1 ? '−' : ' '}
                  </span>
                  <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', flex: 1 }}>
                    {row.text || ' '}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <span style={{ color: 'var(--knit-text-muted)' }}>
            Sélectionnez une version pour comparer le diff.
          </span>
        )}
      </div>
    </div>
  );
};
