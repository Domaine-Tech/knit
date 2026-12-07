import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { editorStatusStore } from '../../stores/editorStatusStore';
import { tabStore } from '../../stores/tabStore';
import { networkStore } from '../../stores/networkStore';
import { vaultConfigStore } from '../../stores/vaultConfigStore';
import { DuotoneIcon } from '../Icons/DuotoneIcon';

/**
 * Barre de statut inférieure sobre (24px) : position curseur, mots, temps de lecture, sauvegarde et P2P.
 */
export const StatusBar: React.FC = () => {
  const editorSnap = useSyncExternalStore(
    editorStatusStore.subscribe,
    editorStatusStore.getSnapshot
  );

  const [tabInfo, setTabInfo] = useState(() => {
    const tab = tabStore.currentFocusedTab;
    return {
      path: tab?.path ?? null,
      isDirty: Boolean(tab?.isDirty),
      docType: tab?.docType ?? 'note',
    };
  });

  const [netInfo, setNetInfo] = useState(() => ({
    active: networkStore.isNetworkActive,
    peers: networkStore.connectedPeers.length,
    lanOnly: Boolean(vaultConfigStore.config.lan_only),
  }));

  useEffect(() => {
    const syncTab = () => {
      const tab = tabStore.currentFocusedTab;
      setTabInfo((prev) => {
        const nextPath = tab?.path ?? null;
        const nextDirty = Boolean(tab?.isDirty);
        const nextType = tab?.docType ?? 'note';
        if (prev.path === nextPath && prev.isDirty === nextDirty && prev.docType === nextType) {
          return prev;
        }
        return { path: nextPath, isDirty: nextDirty, docType: nextType };
      });
    };
    const syncNet = () => {
      setNetInfo({
        active: networkStore.isNetworkActive,
        peers: networkStore.connectedPeers.length,
        lanOnly: Boolean(vaultConfigStore.config.lan_only),
      });
    };

    const u1 = tabStore.subscribe(syncTab);
    const u2 = networkStore.subscribe(syncNet);
    const u3 = vaultConfigStore.subscribe(syncNet);
    return () => {
      u1();
      u2();
      u3();
    };
  }, []);

  const p2pLabel = !netInfo.active
    ? 'Hors-ligne'
    : netInfo.peers > 0
    ? `${netInfo.peers} pair${netInfo.peers > 1 ? 's' : ''}`
    : netInfo.lanOnly
    ? 'LAN strict'
    : 'P2P prêt';

  const showEditorMetrics = Boolean(tabInfo.path && tabInfo.docType === 'note' && editorSnap.path === tabInfo.path);

  return (
    <footer
      aria-label="Barre de statut"
      style={{
        height: 24,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 12px',
        borderTop: '1px solid var(--knit-border)',
        backgroundColor: 'var(--knit-bg)',
        color: 'var(--knit-text-muted)',
        fontSize: 11,
        fontFamily: 'var(--knit-font)',
        userSelect: 'none',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        {tabInfo.path ? (
          <>
            <span
              style={{
                color: tabInfo.isDirty ? 'var(--knit-warning)' : 'var(--knit-text-secondary)',
                fontWeight: 500,
              }}
            >
              {tabInfo.isDirty ? 'Modifié' : 'Enregistré'}
            </span>
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontFamily: 'var(--knit-font-mono)',
                fontSize: 10.5,
              }}
            >
              {tabInfo.path}
            </span>
          </>
        ) : (
          <span>Aucun document ouvert</span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
        {showEditorMetrics && (
          <>
            <span style={{ fontFamily: 'var(--knit-font-mono)' }}>
              Ln {editorSnap.line}, Col {editorSnap.col}
            </span>
            <span>{editorSnap.words} mots</span>
            <span>{editorSnap.chars} car.</span>
            <span>~{Math.max(1, editorSnap.readingMin)} min</span>
          </>
        )}
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            color: netInfo.peers > 0 ? 'var(--knit-success)' : 'var(--knit-text-secondary)',
          }}
        >
          <span
            aria-hidden
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor:
                netInfo.peers > 0
                  ? 'var(--knit-success)'
                  : netInfo.active
                  ? 'var(--knit-primary)'
                  : 'var(--knit-text-muted)',
            }}
          />
          <DuotoneIcon name="share" size={11} />
          <span>{p2pLabel}</span>
        </span>
      </div>
    </footer>
  );
};
