import React, { useState } from 'react';
import type { P2PActivityEntry } from '../../types';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { vaultStore } from '../../stores/vaultStore';
import { tabStore } from '../../stores/tabStore';

interface NetworkActivitySectionProps {
  divergentFiles: string[];
  activityLog: P2PActivityEntry[];
  onDismissDivergent: (relPath: string) => void;
  onCloseModal: () => void;
}

export const NetworkActivitySection: React.FC<NetworkActivitySectionProps> = ({
  divergentFiles,
  activityLog,
  onDismissDivergent,
  onCloseModal,
}) => {
  const [logExpanded, setLogExpanded] = useState(false);

  const openDivergent = async (relPath: string) => {
    try {
      const content = await vaultStore.readFile(relPath);
      tabStore.openTab(relPath, false, content);
      onCloseModal();
    } catch {
      tabStore.openTab(relPath, false);
      onCloseModal();
    }
  };

  if (divergentFiles.length === 0 && activityLog.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {divergentFiles.length > 0 && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--knit-radius-md)',
            border: '1px solid var(--knit-warning)',
            backgroundColor: 'var(--knit-warning-bg)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--knit-warning)' }}>
            <DuotoneIcon name="warning" size={14} />
            <span>{divergentFiles.length} fichier(s) divergent(s) conservé(s) localement</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {divergentFiles.map((relPath) => (
              <div
                key={relPath}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 11,
                }}
              >
                <button
                  type="button"
                  className="knit-btn-ghost"
                  onClick={() => void openDivergent(relPath)}
                  style={{ padding: '2px 6px', fontSize: 11, textAlign: 'left', flex: 1, justifyContent: 'flex-start' }}
                >
                  {relPath}
                </button>
                <button
                  type="button"
                  className="knit-btn-ghost"
                  onClick={() => onDismissDivergent(relPath)}
                  data-tooltip="Marquer comme vérifié"
                  style={{ padding: 2 }}
                >
                  <DuotoneIcon name="close" size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activityLog.length > 0 && (
        <div
          style={{
            border: '1px solid var(--knit-border)',
            borderRadius: 'var(--knit-radius-md)',
            backgroundColor: 'var(--knit-bg)',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            onClick={() => setLogExpanded((v) => !v)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              background: 'transparent',
              color: 'var(--knit-text-secondary)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span>Journal d’activité P2P ({activityLog.length})</span>
            <DuotoneIcon name={logExpanded ? 'chevron-down' : 'chevron-right'} size={12} />
          </button>
          {logExpanded && (
            <div
              style={{
                maxHeight: 160,
                overflowY: 'auto',
                borderTop: '1px solid var(--knit-border)',
                padding: '6px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
                fontSize: 11,
              }}
            >
              {activityLog.map((entry) => (
                <div
                  key={entry.id}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
                >
                  <span
                    style={{
                      color:
                        entry.kind === 'conflict'
                          ? 'var(--knit-warning)'
                          : 'var(--knit-text)',
                    }}
                  >
                    {entry.message}
                  </span>
                  <span style={{ color: 'var(--knit-text-muted)', flexShrink: 0 }}>
                    {new Date(entry.timestamp).toLocaleTimeString('fr-FR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
