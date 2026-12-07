import React, { useMemo } from 'react';
import { DuotoneIcon } from '../Icons/DuotoneIcon';

export interface OutlineHeading {
  level: number;
  text: string;
  lineNumber: number;
}

export function extractOutlineHeadings(content: string): OutlineHeading[] {
  const lines = content.split(/\r?\n/);
  const result: OutlineHeading[] = [];
  let i = 0;

  if (lines[0]?.trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i].trim() !== '---') i++;
    if (i < lines.length) i++;
  }

  let inFence = false;
  for (; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (match) {
      result.push({
        level: match[1].length,
        text: match[2].replace(/\s+#+\s*$/, '').trim(),
        lineNumber: i + 1,
      });
    }
  }
  return result;
}

interface OutlinePanelProps {
  content: string;
  onJumpToLine: (lineNumber: number) => void;
}

/**
 * Panneau Plan (TOC) latéral extractant la hiérarchie des titres de la note courante.
 */
export const OutlinePanel: React.FC<OutlinePanelProps> = ({ content, onJumpToLine }) => {
  const headings = useMemo(() => extractOutlineHeadings(content), [content]);
  const minLevel = useMemo(
    () => headings.reduce((min, h) => Math.min(min, h.level), 6),
    [headings]
  );

  return (
    <div
      style={{
        padding: '10px 14px',
        backgroundColor: 'var(--knit-bg)',
        maxHeight: 220,
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--knit-text-secondary)',
          marginBottom: 8,
        }}
      >
        <DuotoneIcon name="file-text" size={12} />
        <span>Plan du document ({headings.length})</span>
      </div>

      {headings.length === 0 ? (
        <div style={{ fontSize: 11, color: 'var(--knit-text-muted)' }}>
          Aucun titre Markdown (#) dans cette note.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {headings.map((h, idx) => (
            <button
              key={`${h.lineNumber}-${idx}`}
              type="button"
              onClick={() => onJumpToLine(h.lineNumber)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                width: '100%',
                textAlign: 'left',
                padding: '3px 6px',
                paddingLeft: `${6 + (h.level - minLevel) * 12}px`,
                borderRadius: 'var(--knit-radius-xs)',
                fontSize: 11.5,
                fontWeight: h.level === 1 ? 600 : 400,
                color: h.level === 1 ? 'var(--knit-text)' : 'var(--knit-text-secondary)',
                cursor: 'pointer',
                transition: 'background-color var(--knit-duration-fast)',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--knit-surface-hover)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <span style={{ fontSize: 10, color: 'var(--knit-text-muted)', fontFamily: 'var(--knit-font-mono)' }}>
                H{h.level}
              </span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {h.text}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
