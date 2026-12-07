import React, { useState } from 'react';
import { packageContextForAI } from '../../utils';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { BacklinksPanel } from './BacklinksPanel';
import { OutlinePanel } from './OutlinePanel';
import { GraphView } from '../Graph/GraphView';

export interface EditorChromeProps {
  path: string;
  content: string;
  backlinks: string[];
  unlinkedMentions: string[];
  isBacklinksPanelOpen: boolean;
  onToggleBacklinksPanel: () => void;
  isFullWidth: boolean;
  onToggleFullWidth: () => void;
  onNavigateFile?: (path: string) => void;
  onJumpToLine?: (lineNumber: number) => void;
}

/**
 * Chrome lecture de l'éditeur : fil d'Ariane, plan, rétroliens, graphe, largeur, Packager IA.
 */
export const EditorChrome: React.FC<EditorChromeProps> = ({
  path,
  content,
  backlinks,
  unlinkedMentions,
  isBacklinksPanelOpen,
  onToggleBacklinksPanel,
  isFullWidth,
  onToggleFullWidth,
  onNavigateFile,
  onJumpToLine,
}) => {
  const [isGraphOpen, setIsGraphOpen] = useState(false);
  const [isOutlineOpen, setIsOutlineOpen] = useState(false);
  const segments = path.replace(/\\/g, '/').split('/').filter(Boolean);

  return (
    <>
      <div
        style={{
          padding: '4px 20px',
          backgroundColor: 'var(--knit-surface)',
          borderBottom: '1px solid var(--knit-border)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          fontSize: '12px',
          userSelect: 'none',
        }}
      >
        {/* Fil d'Ariane (Breadcrumbs) */}
        <nav
          aria-label="Chemin du document"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            minWidth: 0,
            overflow: 'hidden',
            color: 'var(--knit-text-muted)',
            fontSize: 11,
            marginRight: 4,
          }}
        >
          {segments.map((seg, idx) => {
            const isLast = idx === segments.length - 1;
            return (
              <React.Fragment key={`${seg}-${idx}`}>
                {idx > 0 && <span style={{ opacity: 0.5 }}>/</span>}
                <span
                  style={{
                    color: isLast ? 'var(--knit-text)' : 'var(--knit-text-muted)',
                    fontWeight: isLast ? 600 : 400,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {seg}
                </span>
              </React.Fragment>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onToggleBacklinksPanel}
          data-tooltip="Afficher l'inspecteur des rétroliens"
          style={{
            background: isBacklinksPanelOpen ? 'var(--knit-primary-alpha)' : 'none',
            border: '1px solid var(--knit-border)',
            padding: '2px 8px',
            borderRadius: 'var(--knit-radius-xs)',
            color: isBacklinksPanelOpen ? 'var(--knit-primary)' : 'var(--knit-text-muted)',
            fontSize: '11px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            flexShrink: 0,
          }}
        >
          <DuotoneIcon name="link" size={12} />
          <span>
            {backlinks.length} lié{backlinks.length > 1 ? 's' : ''}
            {unlinkedMentions.length > 0 ? ` • ${unlinkedMentions.length} non lié(s)` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsOutlineOpen((v) => !v)}
          data-tooltip="Afficher le plan (table des matières)"
          style={{
            background: isOutlineOpen ? 'var(--knit-primary-alpha)' : 'none',
            border: '1px solid var(--knit-border)',
            padding: '2px 8px',
            borderRadius: 'var(--knit-radius-xs)',
            color: isOutlineOpen ? 'var(--knit-primary)' : 'var(--knit-text-muted)',
            fontSize: '11px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            flexShrink: 0,
          }}
        >
          <DuotoneIcon name="file-text" size={12} />
          <span>Plan</span>
        </button>

        <button
          type="button"
          onClick={() => setIsGraphOpen((v) => !v)}
          data-tooltip="Vue graphe local (WikiLinks & rétroliens)"
          style={{
            background: isGraphOpen ? 'var(--knit-primary-alpha)' : 'none',
            border: '1px solid var(--knit-border)',
            padding: '2px 8px',
            borderRadius: 'var(--knit-radius-xs)',
            color: isGraphOpen ? 'var(--knit-primary)' : 'var(--knit-text-muted)',
            fontSize: '11px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            flexShrink: 0,
          }}
        >
          <DuotoneIcon name="graph" size={12} />
          <span>Graphe</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullWidth}
          data-tooltip={isFullWidth ? 'Basculer en centré' : 'Basculer en pleine largeur'}
          style={{
            background: 'none',
            border: '1px solid var(--knit-border)',
            padding: '2px 7px',
            borderRadius: 'var(--knit-radius-xs)',
            color: 'var(--knit-text-muted)',
            fontSize: '11px',
            cursor: 'pointer',
            marginLeft: 'auto',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0,
          }}
        >
          <DuotoneIcon name="slider" size={12} />
          <span>{isFullWidth ? 'Pleine largeur' : 'Centré'}</span>
        </button>

        <button
          type="button"
          onClick={() => packageContextForAI(path, content)}
          data-tooltip="Copier le contexte IA au format <document>"
          data-shortcut="Ctrl+Shift+C"
          style={{
            background: 'none',
            border: '1px solid var(--knit-border)',
            padding: '2px 8px',
            borderRadius: 'var(--knit-radius-xs)',
            color: 'var(--knit-primary)',
            fontSize: '11px',
            cursor: 'pointer',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0,
          }}
        >
          <DuotoneIcon name="command" size={12} />
          <span>Packager IA</span>
        </button>
      </div>

      {(isBacklinksPanelOpen || isOutlineOpen || isGraphOpen) && (
        <div style={{ display: 'flex', borderBottom: '1px solid var(--knit-border)', width: '100%' }}>
          {isBacklinksPanelOpen && (
            <div style={{ flex: isGraphOpen || isOutlineOpen ? '0 0 280px' : 1, minWidth: 0, borderRight: isGraphOpen || isOutlineOpen ? '1px solid var(--knit-border)' : 'none' }}>
              <BacklinksPanel backlinks={backlinks} unlinkedMentions={unlinkedMentions} />
            </div>
          )}
          {isOutlineOpen && (
            <div style={{ flex: isGraphOpen ? '0 0 260px' : 1, minWidth: 0, borderRight: isGraphOpen ? '1px solid var(--knit-border)' : 'none' }}>
              <OutlinePanel
                content={content}
                onJumpToLine={(line) => onJumpToLine?.(line)}
              />
            </div>
          )}
          {isGraphOpen && (
            <div style={{ flex: 1, minWidth: 0, width: '100%' }}>
              <GraphView
                centerPath={path}
                onOpenFile={(p) => onNavigateFile?.(p)}
                onClose={() => setIsGraphOpen(false)}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
};
