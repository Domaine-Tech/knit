import React, { useMemo, useState } from 'react';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { toast } from '../../stores/toastStore';
import { copyDebugJson, dumpDebugConsole, fileStem } from '../../utils';
import {
  useCanvasDocument,
  useCanvasViewport,
  useDebugMode,
  useDelayedHoverPreview,
  useRegisterDebugStats,
} from '../../hooks';
import type { CanvasData, CanvasDebugReport, CanvasNode } from '../../types';
import { CanvasDebugHUD } from './CanvasDebugHUD';
import { DocViewChrome } from '../Workspace/DocViewChrome';
import { CANVAS_COLOR_SWATCHES, CanvasNodeCard } from './CanvasNodeCard';

interface CanvasViewProps {
  path: string;
  content: string;
  onUpdateContent: (path: string, content: string) => void;
  onOpenFile: (path: string) => void;
  onSwitchToEditor?: () => void;
  /** Mode lecture (Zen / Hover) : pas de DnD / édition nœuds. */
  readOnly?: boolean;
  /** Hover Preview uniquement : masquer la toolbar. */
  compactChrome?: boolean;
}

export const CanvasView: React.FC<CanvasViewProps> = ({
  path,
  content,
  onUpdateContent,
  onOpenFile,
  onSwitchToEditor,
  readOnly = false,
  compactChrome = false,
}) => {
  const hoverPreview = useDelayedHoverPreview(0);
  const { data, setData, parseOk, parseError, persist, writeContent } = useCanvasDocument({
    path,
    content,
    onUpdateContent,
    readOnly,
  });
  const {
    pan,
    setPan,
    zoom,
    setZoom,
    isPanning,
    activeDragNodeId,
    isDragOverCanvas,
    setIsDragOverCanvas,
    spaceRef,
    onNodePointerDown,
    onNodeResizeDown,
    onBackgroundPointerDown,
    onPointerMove,
    onPointerUp,
    onWheel,
  } = useCanvasViewport({
    setData,
    writeContent,
    readOnly,
    onCancelHover: () => hoverPreview.cancel(true),
  });

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [isConnectMode, setIsConnectMode] = useState(false);

  const { isDebugActive, toggleDebug } = useDebugMode();

  const nodeById = useMemo(() => {
    const map = new Map<string, CanvasNode>();
    for (const node of data.nodes) map.set(node.id, node);
    return map;
  }, [data.nodes]);

  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) ?? null : null;

  const canvasDebugReport = useMemo((): CanvasDebugReport => {
    return {
      path,
      nodesCount: data.nodes.length,
      edgesCount: data.edges.length,
      panX: pan.x,
      panY: pan.y,
      zoom,
      activeDragNodeId,
      parseOk,
    };
  }, [path, data.nodes.length, data.edges.length, pan.x, pan.y, zoom, activeDragNodeId, parseOk]);

  useRegisterDebugStats('canvas', canvasDebugReport);

  const addCard = () => {
    if (readOnly || !parseOk) return;
    const id = `n${Date.now()}`;
    const next: CanvasData = {
      ...data,
      nodes: [
        ...data.nodes,
        {
          id,
          type: 'text',
          x: Math.round((160 - pan.x) / zoom + (data.nodes.length % 5) * 28),
          y: Math.round((120 - pan.y) / zoom + (data.nodes.length % 5) * 20),
          width: 220,
          height: 100,
          text: 'Nouvelle carte',
        },
      ],
    };
    persist(next);
    setSelectedNodeId(id);
  };

  const handleSelectNode = (nodeId: string) => {
    if (isConnectMode && !readOnly) {
      if (!connectSourceId) {
        setConnectSourceId(nodeId);
        return;
      }
      if (connectSourceId !== nodeId) {
        const exists = data.edges.some(
          (ed) => ed.fromNode === connectSourceId && ed.toNode === nodeId
        );
        if (!exists) {
          persist({
            ...data,
            edges: [
              ...data.edges,
              { id: `e${Date.now()}`, fromNode: connectSourceId, toNode: nodeId },
            ],
          });
        }
      }
      setConnectSourceId(null);
      setIsConnectMode(false);
      return;
    }
    setSelectedNodeId(nodeId);
  };

  const handleUpdateText = (nodeId: string, text: string) => {
    persist({
      ...data,
      nodes: data.nodes.map((n) => (n.id === nodeId ? { ...n, text } : n)),
    });
  };

  const handleDeleteNode = (nodeId: string) => {
    if (readOnly) return;
    persist({
      nodes: data.nodes.filter((n) => n.id !== nodeId),
      edges: data.edges.filter((ed) => ed.fromNode !== nodeId && ed.toNode !== nodeId),
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const handleSetNodeColor = (nodeId: string, colorKey: string) => {
    persist({
      ...data,
      nodes: data.nodes.map((n) =>
        n.id === nodeId ? { ...n, color: colorKey || undefined } : n
      ),
    });
  };

  const handleDeleteEdge = (edgeId: string) => {
    if (readOnly) return;
    persist({
      ...data,
      edges: data.edges.filter((ed) => ed.id !== edgeId),
    });
  };

  return (
    <div
      className={readOnly ? 'knit-view-readonly' : undefined}
      style={{
        position: 'relative',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <DocViewChrome
        icon="canvas"
        title="Canvas"
        compactChrome={compactChrome}
        onSwitchToEditor={onSwitchToEditor}
      >
        {!readOnly && parseOk && (
          <>
            <button type="button" className="knit-btn" onClick={addCard} style={{ fontSize: 11 }}>
              <DuotoneIcon name="plus" size={12} />
              <span>Carte</span>
            </button>
            <button
              type="button"
              className={`knit-btn ${isConnectMode ? 'knit-btn-primary' : ''}`}
              onClick={() => {
                setIsConnectMode((v) => !v);
                setConnectSourceId(null);
              }}
              data-tooltip={
                isConnectMode
                  ? 'Cliquer sur la carte source puis la carte cible'
                  : 'Relier deux cartes par une flèche'
              }
              style={{ fontSize: 11 }}
            >
              <DuotoneIcon name="link" size={12} />
              <span>{connectSourceId ? 'Choisir cible…' : 'Relier'}</span>
            </button>
          </>
        )}

        {!readOnly && selectedNode && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 4 }}>
            {CANVAS_COLOR_SWATCHES.map((sw) => {
              const active = (selectedNode.color || '') === sw.key;
              return (
                <button
                  key={sw.key || 'none'}
                  type="button"
                  data-tooltip={`Couleur : ${sw.label}`}
                  onClick={() => handleSetNodeColor(selectedNode.id, sw.key)}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    backgroundColor: sw.key ? sw.css : 'var(--knit-surface)',
                    border: active ? '2px solid var(--knit-text)' : '1px solid var(--knit-border)',
                    padding: 0,
                    cursor: 'pointer',
                  }}
                />
              );
            })}
          </div>
        )}

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
          <button
            type="button"
            className="knit-btn"
            onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))}
            data-tooltip="Dézoomer"
            style={{ fontSize: 11 }}
          >
            −
          </button>
          <button
            type="button"
            className="knit-btn"
            onClick={() => {
              setZoom(1);
              setPan({ x: 40, y: 40 });
            }}
            data-tooltip="Réinitialiser zoom & centrage"
            style={{ fontSize: 11, minWidth: 48 }}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            className="knit-btn"
            onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
            data-tooltip="Zoomer"
            style={{ fontSize: 11 }}
          >
            +
          </button>
        </div>
      </DocViewChrome>

      {!parseOk ? (
        <div
          style={{
            margin: 24,
            padding: 20,
            borderRadius: 'var(--knit-radius-md)',
            border: '1px solid var(--knit-danger)',
            backgroundColor: 'var(--knit-danger-bg)',
            color: 'var(--knit-text)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            maxWidth: 520,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--knit-danger)' }}>
            <DuotoneIcon name="warning" size={16} />
            <span>JSON Canvas invalide — contenu original préservé</span>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--knit-text-secondary)' }}>
            {parseError || 'Le bloc JSON Canvas contient une erreur de syntaxe.'}
          </p>
          {onSwitchToEditor && (
            <div>
              <button type="button" className="knit-btn knit-btn-primary" onClick={onSwitchToEditor}>
                Ouvrir le Source
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          ref={spaceRef}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedNodeId(null);
              if (isConnectMode) {
                setConnectSourceId(null);
                setIsConnectMode(false);
              }
            }
            onBackgroundPointerDown(e);
          }}
          onDragOver={(e) => {
            if (readOnly) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            if (!isDragOverCanvas) setIsDragOverCanvas(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDragOverCanvas(false);
            }
          }}
          onDrop={(e) => {
            if (readOnly) return;
            e.preventDefault();
            setIsDragOverCanvas(false);
            const droppedPath =
              e.dataTransfer.getData('application/knit-file') ||
              e.dataTransfer.getData('text/plain');
            if (!droppedPath) return;

            const rect = spaceRef.current?.getBoundingClientRect();
            const clientX = e.clientX - (rect?.left ?? 0);
            const clientY = e.clientY - (rect?.top ?? 0);
            const x = Math.round((clientX - pan.x) / zoom);
            const y = Math.round((clientY - pan.y) / zoom);

            const cleanName = fileStem(droppedPath) || droppedPath;
            const id = `node-${Date.now()}`;
            const newNode: CanvasNode = {
              id,
              type: 'file',
              file: droppedPath,
              text: cleanName,
              x,
              y,
              width: 220,
              height: 90,
            };
            persist({ ...data, nodes: [...data.nodes, newNode] });
            toast.success('Note ajoutée au Canvas', cleanName);
          }}
          style={{
            flex: 1,
            overflow: 'hidden',
            position: 'relative',
            background:
              'radial-gradient(circle at 1px 1px, var(--knit-border) 1px, transparent 0)',
            backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
            cursor: isPanning || activeDragNodeId ? 'grabbing' : isConnectMode ? 'crosshair' : 'grab',
          }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onWheel={onWheel}
        >
          {isDragOverCanvas && !readOnly && (
            <div
              style={{
                position: 'absolute',
                inset: 16,
                border: '2px dashed var(--knit-primary)',
                borderRadius: 'var(--knit-radius-lg)',
                backgroundColor: 'rgba(234, 179, 8, 0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                color: 'var(--knit-primary)',
                fontSize: 15,
                fontWeight: 600,
                pointerEvents: 'none',
                zIndex: 50,
                boxShadow: '0 0 20px var(--knit-primary-alpha)',
              }}
            >
              <DuotoneIcon name="plus" size={20} />
              <span>Déposer la note sur le Canvas pour créer une carte</span>
            </div>
          )}

          <svg
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <marker
                id="canvas-arrow"
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L6,3 L0,6 Z" fill="var(--knit-primary)" />
              </marker>
            </defs>
            {data.edges.map((edge) => {
              const from = nodeById.get(edge.fromNode);
              const to = nodeById.get(edge.toNode);
              if (!from || !to) return null;
              const x1 = pan.x + (from.x + from.width / 2) * zoom;
              const y1 = pan.y + (from.y + from.height / 2) * zoom;
              const x2 = pan.x + (to.x + to.width / 2) * zoom;
              const y2 = pan.y + (to.y + to.height / 2) * zoom;
              return (
                <g key={edge.id} style={{ pointerEvents: readOnly ? 'none' : 'stroke' }}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="transparent"
                    strokeWidth={12}
                    style={{ cursor: readOnly ? 'default' : 'pointer' }}
                    data-tooltip={readOnly ? undefined : 'Cliquer pour supprimer le lien'}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteEdge(edge.id);
                    }}
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="var(--knit-primary)"
                    strokeWidth={2}
                    markerEnd="url(#canvas-arrow)"
                    opacity={0.75}
                    style={{ pointerEvents: 'none' }}
                  />
                </g>
              );
            })}
          </svg>

          {data.nodes.map((node) => (
            <CanvasNodeCard
              key={node.id}
              node={node}
              pan={pan}
              zoom={zoom}
              readOnly={readOnly}
              isDragged={activeDragNodeId === node.id}
              isSelected={selectedNodeId === node.id}
              isConnectSource={connectSourceId === node.id}
              isConnectingMode={isConnectMode}
              isDebugActive={isDebugActive}
              onPointerDown={onNodePointerDown}
              onResizeDown={onNodeResizeDown}
              onSelect={handleSelectNode}
              onUpdateText={handleUpdateText}
              onDeleteNode={handleDeleteNode}
              onOpenFile={onOpenFile}
              onHoverSchedule={hoverPreview.schedule}
              onHoverCancel={hoverPreview.cancel}
            />
          ))}
        </div>
      )}

      {isDebugActive && (
        <CanvasDebugHUD
          report={canvasDebugReport}
          onCopyJson={() => {
            void copyDebugJson(
              { report: canvasDebugReport, data },
              'Rapport Canvas copié',
              `${data.nodes.length} nœud(s).`
            );
          }}
          onDumpConsole={() => {
            dumpDebugConsole('CANVAS', canvasDebugReport, data);
          }}
          onClose={toggleDebug}
        />
      )}
    </div>
  );
};
