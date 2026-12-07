import React, { useMemo, useState } from 'react';
import {
  parseGfmTableDocument,
  serializeGfmTableDocument,
  type GfmTableDocument,
} from '../../utils/gfmTableParser';
import { copyTextWithToast, fileStem } from '../../utils';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { DocViewChrome } from '../Workspace/DocViewChrome';

interface GfmTableViewProps {
  path: string;
  content: string;
  onUpdateContent: (path: string, content: string) => void;
  onSwitchToEditor?: () => void;
  readOnly?: boolean;
  compactChrome?: boolean;
}

/**
 * Vue interactive pour tableaux GFM natifs (`| Col | Col |`), avec édition inline, tri, filtre et export.
 */
export const GfmTableView: React.FC<GfmTableViewProps> = ({
  path,
  content,
  onUpdateContent,
  onSwitchToEditor,
  readOnly = false,
  compactChrome = false,
}) => {
  const doc = useMemo(() => parseGfmTableDocument(content), [content]);
  const [filter, setFilter] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null);
  const [editValue, setEditValue] = useState('');

  if (!doc) return null;

  const commit = (next: GfmTableDocument) => {
    if (readOnly) return;
    onUpdateContent(path, serializeGfmTableDocument(next));
  };

  const indexedRows = doc.rows.map((cells, idx) => ({ cells, origIdx: idx }));
  const filteredRows = indexedRows.filter(({ cells }) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return cells.some((c) => c.toLowerCase().includes(q));
  });
  const sortedRows =
    sortCol === null
      ? filteredRows
      : [...filteredRows].sort((a, b) => {
          const cmp = (a.cells[sortCol] ?? '').localeCompare(b.cells[sortCol] ?? '', 'fr', { numeric: true });
          return sortAsc ? cmp : -cmp;
        });

  const handleSort = (colIdx: number) => {
    if (sortCol === colIdx) {
      setSortAsc((v) => !v);
    } else {
      setSortCol(colIdx);
      setSortAsc(true);
    }
  };

  const saveCell = (rowIdx: number, colIdx: number) => {
    const nextRows = doc.rows.map((r, i) =>
      i === rowIdx ? r.map((c, j) => (j === colIdx ? editValue : c)) : r
    );
    commit({ ...doc, rows: nextRows });
    setEditingCell(null);
  };

  const addRow = () => {
    commit({ ...doc, rows: [...doc.rows, doc.headers.map(() => '')] });
  };

  const deleteRow = (origIdx: number) => {
    commit({ ...doc, rows: doc.rows.filter((_, i) => i !== origIdx) });
  };

  const addColumn = () => {
    const idx = doc.headers.length + 1;
    commit({
      ...doc,
      headers: [...doc.headers, `Colonne ${idx}`],
      alignments: [...doc.alignments, 'none'],
      rows: doc.rows.map((r) => [...r, '']),
    });
  };

  const exportCsv = () => {
    const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [doc.headers.map(csvCell).join(','), ...doc.rows.map((r) => r.map(csvCell).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileStem(path) || 'tableau'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={readOnly ? 'knit-view-readonly' : undefined}
      style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--knit-bg)' }}
    >
      <DocViewChrome
        icon="table"
        title={fileStem(path) || 'Tableau'}
        compactChrome={compactChrome}
        onSwitchToEditor={onSwitchToEditor}
        subtitle={
          <span style={{ fontSize: 11, color: 'var(--knit-text-muted)' }}>
            {sortedRows.length} / {doc.rows.length} ligne(s)
          </span>
        }
        trailing={
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="search"
              className="knit-input"
              placeholder="Filtrer…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{ width: 150, height: 26 }}
            />
            {!readOnly && (
              <>
                <button type="button" className="knit-btn" onClick={addRow} data-tooltip="Ajouter une ligne">
                  <DuotoneIcon name="plus" size={12} />
                  <span>Ligne</span>
                </button>
                <button type="button" className="knit-btn" onClick={addColumn} data-tooltip="Ajouter une colonne">
                  <DuotoneIcon name="plus" size={12} />
                  <span>Colonne</span>
                </button>
              </>
            )}
            <button type="button" className="knit-btn" onClick={exportCsv} data-tooltip="Exporter en CSV">
              <DuotoneIcon name="download" size={12} />
              <span>CSV</span>
            </button>
            <button
              type="button"
              className="knit-btn"
              onClick={() => void copyTextWithToast(serializeGfmTableDocument({ ...doc, prefix: '', suffix: '' }), 'Tableau Markdown copié')}
              data-tooltip="Copier le tableau Markdown"
            >
              <DuotoneIcon name="copy" size={12} />
            </button>
          </div>
        }
      />

      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: compactChrome ? '8px 10px' : '12px 18px' }}>
        <table style={{ width: '100%', minWidth: 520, borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr>
              {doc.headers.map((h, colIdx) => (
                <th
                  key={colIdx}
                  onClick={() => handleSort(colIdx)}
                  style={{
                    textAlign: doc.alignments[colIdx] === 'none' ? 'left' : doc.alignments[colIdx],
                    padding: '8px 10px',
                    borderBottom: '2px solid var(--knit-border)',
                    background: 'var(--knit-surface)',
                    color: 'var(--knit-text)',
                    fontWeight: 600,
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                >
                  {h}
                  {sortCol === colIdx ? (sortAsc ? ' ↑' : ' ↓') : ''}
                </th>
              ))}
              {!readOnly && (
                <th style={{ width: 42, borderBottom: '2px solid var(--knit-border)', background: 'var(--knit-surface)' }} />
              )}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map(({ cells, origIdx }) => (
              <tr key={origIdx} style={{ borderBottom: '1px solid var(--knit-border-subtle)' }}>
                {cells.map((cell, colIdx) => {
                  const isEditing = editingCell?.row === origIdx && editingCell?.col === colIdx;
                  return (
                    <td
                      key={colIdx}
                      onDoubleClick={() => {
                        if (readOnly) return;
                        setEditingCell({ row: origIdx, col: colIdx });
                        setEditValue(cell);
                      }}
                      style={{
                        textAlign: doc.alignments[colIdx] === 'none' ? 'left' : doc.alignments[colIdx],
                        padding: '6px 10px',
                        color: 'var(--knit-text)',
                        cursor: readOnly ? 'default' : 'text',
                      }}
                    >
                      {isEditing ? (
                        <input
                          autoFocus
                          type="text"
                          className="knit-input"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={() => saveCell(origIdx, colIdx)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveCell(origIdx, colIdx);
                            if (e.key === 'Escape') setEditingCell(null);
                          }}
                          style={{ width: '100%', height: 24 }}
                        />
                      ) : (
                        cell || <span style={{ color: 'var(--knit-text-muted)' }}>—</span>
                      )}
                    </td>
                  );
                })}
                {!readOnly && (
                  <td style={{ padding: '4px 8px', textAlign: 'right' }}>
                    <button
                      type="button"
                      className="knit-btn knit-btn-icon"
                      aria-label="Supprimer la ligne"
                      data-tooltip="Supprimer la ligne"
                      onClick={() => deleteRow(origIdx)}
                      style={{ width: 24, height: 24 }}
                    >
                      <DuotoneIcon name="trash" size={12} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
