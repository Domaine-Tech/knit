import React, { useState } from 'react';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import type { CanvasNode } from '../../types';

export const CANVAS_COLOR_SWATCHES: { key: string; label: string; css: string }[] = [
  { key: '', label: 'Neutre', css: 'var(--knit-border)' },
  { key: '1', label: 'Rouge', css: '#ef4444' },
  { key: '2', label: 'Orange', css: '#f59e0b' },
  { key: '3', label: 'Jaune', css: '#eab308' },
  { key: '4', label: 'Vert', css: '#10b981' },
  { key: '5', label: 'Bleu', css: '#3b82f6' },
  { key: '6', label: 'Violet', css: '#8b5cf6' },
];

export function resolveCanvasColor(color?: string): string | null {
  if (!color) return null;
  const preset = CANVAS_COLOR_SWATCHES.find((c) => c.key === color);
  if (preset && preset.key) return preset.css;
  if (/^#[0-9a-fA-F]{3,8}$/.test(color)) return color;
  return null;
}

interface CanvasNodeCardProps {
  node: CanvasNode;
  pan: { x: number; y: number };
  zoom: number;
  readOnly: boolean;
  isDragged: boolean;
  isSelected: boolean;
  isConnectSource: boolean;
  isConnectingMode: boolean;
  isDebugActive: boolean;
  onPointerDown: (e: React.PointerEvent, node: CanvasNode) => void;
  onResizeDown: (e: React.PointerEvent, node: CanvasNode) => void;
  onSelect: (nodeId: string) => void;
  onUpdateText: (nodeId: string, text: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onOpenFile: (file: string) => void;
  onHoverSchedule: (file: string, x: number, y: number) => void;
  onHoverCancel: (immediate?: boolean) => void;
}

export const CanvasNodeCard: React.FC<CanvasNodeCardProps> = React.memo(
  ({
    node,
    pan,
    zoom,
    readOnly,
    isDragged,
    isSelected,
    isConnectSource,
    isConnectingMode,
    isDebugActive,
    onPointerDown,
    onResizeDown,
    onSelect,
    onUpdateText,
    onDeleteNode,
    onOpenFile,
    onHoverSchedule,
    onHoverCancel,
  }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [draft, setDraft] = useState(node.text || node.label || '');
    const accent = resolveCanvasColor(node.color);

    const commitEdit = () => {
      setIsEditing(false);
      if (draft !== (node.text || '')) {
        onUpdateText(node.id, draft);
      }
    };

    const borderCss = isConnectSource
      ? '2px solid var(--knit-success)'
      : isDragged || isSelected
        ? '2px solid var(--knit-primary)'
        : accent
          ? `1.5px solid ${accent}`
          : '1px solid var(--knit-border)';

    const bgCss = accent
      ? `color-mix(in srgb, ${accent} 10%, var(--knit-surface))`
      : 'var(--knit-surface)';

    return (
      <div
        onPointerDown={(e) => {
          onSelect(node.id);
          onPointerDown(e, node);
        }}
        onMouseEnter={(e) => {
          if (isDragged || !node.file) return;
          onHoverSchedule(node.file, e.clientX, e.clientY);
        }}
        onMouseMove={(e) => {
          if (isDragged || !node.file) return;
          onHoverSchedule(node.file, e.clientX, e.clientY);
        }}
        onMouseLeave={() => onHoverCancel()}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (node.file) {
            onHoverCancel(true);
            onOpenFile(node.file);
            return;
          }
          if (!readOnly) {
            setDraft(node.text || node.label || '');
            setIsEditing(true);
          }
        }}
        style={{
          position: 'absolute',
          left: pan.x + node.x * zoom,
          top: pan.y + node.y * zoom,
          width: node.width * zoom,
          height: node.height * zoom,
          padding: 10 * zoom,
          borderRadius: 'var(--knit-radius-md)',
          border: borderCss,
          background: bgCss,
          boxShadow: isDragged
            ? '0 0 16px var(--knit-primary-alpha), 0 8px 24px rgba(0,0,0,0.35)'
            : '0 1px 3px color-mix(in srgb, #000 8%, transparent)',
          fontSize: Math.max(10, 13 * zoom),
          cursor: isConnectingMode ? 'crosshair' : isDragged ? 'grabbing' : 'grab',
          userSelect: isEditing ? 'text' : 'none',
          zIndex: isDragged ? 25 : isSelected ? 10 : 2,
          opacity: isDragged ? 0.95 : 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {!readOnly && isSelected && !isEditing && (
          <button
            type="button"
            className="knit-btn-ghost"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteNode(node.id);
            }}
            data-tooltip="Supprimer la carte"
            style={{
              position: 'absolute',
              top: 4,
              right: 4,
              padding: 3,
              borderRadius: 'var(--knit-radius-xs)',
              color: 'var(--knit-text-muted)',
              zIndex: 5,
            }}
          >
            <DuotoneIcon name="trash" size={12} />
          </button>
        )}

        {isEditing ? (
          <textarea
            className="knit-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsEditing(false);
              } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                commitEdit();
              }
            }}
            style={{
              width: '100%',
              height: '100%',
              resize: 'none',
              fontSize: Math.max(10, 12.5 * zoom),
              padding: 4,
            }}
          />
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, flexWrap: 'wrap', overflow: 'hidden' }}>
            {node.file && (
              <DuotoneIcon name="file-markdown" size={Math.max(11, 13 * zoom)} style={{ color: 'var(--knit-primary)', flexShrink: 0 }} />
            )}
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {node.text || node.label || node.file || node.url || 'Carte'}
            </span>
            {isDebugActive && <span className="knit-debug-view-badge">#{node.id.slice(-6)}</span>}
          </div>
        )}

        {!readOnly && (
          <div
            onPointerDown={(e) => onResizeDown(e, node)}
            data-tooltip="Redimensionner"
            style={{
              position: 'absolute',
              right: 2,
              bottom: 2,
              width: 10,
              height: 10,
              cursor: 'nwse-resize',
              borderRight: '2px solid var(--knit-text-muted)',
              borderBottom: '2px solid var(--knit-text-muted)',
              opacity: isSelected ? 0.85 : 0.25,
            }}
          />
        )}
      </div>
    );
  }
);
