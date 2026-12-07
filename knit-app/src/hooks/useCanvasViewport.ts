import { useRef, useState, type RefObject } from 'react';
import type { CanvasData, CanvasNode } from '../types';

export interface UseCanvasViewportParams {
  setData: React.Dispatch<React.SetStateAction<CanvasData>>;
  writeContent: (next: CanvasData) => void;
  readOnly?: boolean;
  onCancelHover?: () => void;
}

/**
 * Pan (fond + molette) / zoom / drag / resize de nœuds du Canvas immersif.
 */
export function useCanvasViewport({
  setData,
  writeContent,
  readOnly = false,
  onCancelHover,
}: UseCanvasViewportParams) {
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [zoom, setZoom] = useState(1);
  const [activeDragNodeId, setActiveDragNodeId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);

  const dragRef = useRef<{ id: string; ox: number; oy: number } | null>(null);
  const resizeRef = useRef<{ id: string; startX: number; startY: number; w: number; h: number } | null>(null);
  const panRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const spaceRef = useRef<HTMLDivElement>(null);

  const onNodePointerDown = (e: React.PointerEvent, node: CanvasNode) => {
    if (readOnly) return;
    if ((e.target as HTMLElement).closest('textarea, button, input')) return;
    e.stopPropagation();
    onCancelHover?.();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      id: node.id,
      ox: e.clientX / zoom - node.x - pan.x / zoom,
      oy: e.clientY / zoom - node.y - pan.y / zoom,
    };
    setActiveDragNodeId(node.id);
  };

  const onNodeResizeDown = (e: React.PointerEvent, node: CanvasNode) => {
    if (readOnly) return;
    e.stopPropagation();
    onCancelHover?.();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    resizeRef.current = {
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      w: node.width,
      h: node.height,
    };
  };

  const onBackgroundPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    onCancelHover?.();
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    setIsPanning(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (panRef.current) {
      const { startX, startY, origX, origY } = panRef.current;
      setPan({ x: origX + (e.clientX - startX), y: origY + (e.clientY - startY) });
      return;
    }

    if (resizeRef.current) {
      const { id, startX, startY, w, h } = resizeRef.current;
      const nextW = Math.max(140, Math.round(w + (e.clientX - startX) / zoom));
      const nextH = Math.max(64, Math.round(h + (e.clientY - startY) / zoom));
      setData((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === id ? { ...n, width: nextW, height: nextH } : n)),
      }));
      return;
    }

    if (!dragRef.current) return;
    const { id, ox, oy } = dragRef.current;
    const x = Math.round(e.clientX / zoom - pan.x / zoom - ox);
    const y = Math.round(e.clientY / zoom - pan.y / zoom - oy);
    setData((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
    }));
  };

  const onPointerUp = () => {
    if (panRef.current) {
      panRef.current = null;
      setIsPanning(false);
    }
    const hadNodeEdit = Boolean(dragRef.current || resizeRef.current);
    dragRef.current = null;
    resizeRef.current = null;
    setActiveDragNodeId(null);
    if (hadNodeEdit) {
      setData((prev) => {
        if (!readOnly) {
          writeContent(prev);
        }
        return prev;
      });
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setZoom((z) => Math.max(0.4, Math.min(2, z - e.deltaY * 0.001)));
    } else {
      setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
    }
  };

  return {
    pan,
    setPan,
    zoom,
    setZoom,
    isPanning,
    activeDragNodeId,
    isDragOverCanvas,
    setIsDragOverCanvas,
    spaceRef: spaceRef as RefObject<HTMLDivElement | null>,
    onNodePointerDown,
    onNodeResizeDown,
    onBackgroundPointerDown,
    onPointerMove,
    onPointerUp,
    onWheel,
  };
}
