import { useCallback, useEffect, useRef, useState } from 'react';
import type { CanvasData } from '../types';
import { parseCanvasSafe, serializeCanvasContent } from '../utils/canvasUtils';

export interface UseCanvasDocumentParams {
  path: string;
  content: string;
  onUpdateContent: (path: string, content: string) => void;
  readOnly?: boolean;
}

/**
 * Parse / sync / persist du document JSON-Canvas (non destructif si JSON malformé).
 */
export function useCanvasDocument({
  path,
  content,
  onUpdateContent,
  readOnly = false,
}: UseCanvasDocumentParams) {
  const initialParsed = parseCanvasSafe(content);
  const [data, setData] = useState<CanvasData>(() => initialParsed.data);
  const [parseError, setParseError] = useState<string | null>(() => initialParsed.error ?? null);
  const lastContentRef = useRef(content);

  useEffect(() => {
    if (content !== lastContentRef.current) {
      lastContentRef.current = content;
      const parsed = parseCanvasSafe(content);
      queueMicrotask(() => {
        setData(parsed.data);
        setParseError(parsed.error ?? null);
      });
    }
  }, [content]);

  const writeContent = useCallback(
    (next: CanvasData) => {
      if (readOnly || parseError) return;
      const serialized = serializeCanvasContent(lastContentRef.current, next);
      lastContentRef.current = serialized;
      onUpdateContent(path, serialized);
    },
    [onUpdateContent, parseError, path, readOnly]
  );

  const persist = useCallback(
    (next: CanvasData) => {
      if (parseError) return;
      setData(next);
      writeContent(next);
    },
    [parseError, writeContent]
  );

  return { data, setData, parseOk: parseError === null, parseError, persist, writeContent };
}
