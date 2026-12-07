import React, { Suspense, useCallback } from 'react';
import { Editor } from '../Editor/Editor';
import type { DocTypeViewRouterProps } from '../../types';

const KanbanView = React.lazy(() => import('../Kanban/KanbanView').then((m) => ({ default: m.KanbanView })));
const TableView = React.lazy(() => import('../Table/TableView').then((m) => ({ default: m.TableView })));
const ImageView = React.lazy(() => import('../Media/ImageView').then((m) => ({ default: m.ImageView })));
const CalendarView = React.lazy(() => import('../Calendar/CalendarView').then((m) => ({ default: m.CalendarView })));
const CanvasView = React.lazy(() => import('../Canvas/CanvasView').then((m) => ({ default: m.CanvasView })));
const SlidesView = React.lazy(() => import('../Slides/SlidesView').then((m) => ({ default: m.SlidesView })));
const GalleryView = React.lazy(() => import('../Gallery/GalleryView').then((m) => ({ default: m.GalleryView })));

const ViewFallback: React.FC = () => (
  <div
    style={{
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 12,
      color: 'var(--knit-text-muted)',
      padding: 16,
    }}
  >
    Chargement de la vue…
  </div>
);

const noopAsync = async (): Promise<void> => undefined;
const noopChange = (_content: string): void => undefined;

/**
 * Routage Doc-Driven partagé : onglets (`DocumentPane`) et Hover Preview.
 * En `preview`, aucune écriture disque et pas de bascule Source.
 */
export const DocTypeViewRouter: React.FC<DocTypeViewRouterProps> = ({
  path,
  content,
  docType,
  mode = 'page',
  readOnly: readOnlyProp = false,
  viewMode = 'visual',
  isDirty = false,
  initialLine,
  onChange,
  onSave,
  onUpdateContent,
  onOpenFile,
  onSwitchToEditor,
  onNavigateFile,
}) => {
  const isPreview = mode === 'preview';
  const isReadOnly = isPreview || readOnlyProp;
  const handleChange = onChange ?? noopChange;
  const handleSave = onSave ?? (() => undefined);
  const handleUpdate = isReadOnly ? noopAsync : (onUpdateContent ?? noopAsync);
  const switchEditor = isPreview || readOnlyProp ? undefined : onSwitchToEditor;

  const openFile = useCallback(
    (filePath: string, line?: number, opts?: { newTab?: boolean }) => {
      onOpenFile?.(filePath, line, opts);
    },
    [onOpenFile]
  );

  const wrapLazy = (node: React.ReactNode): React.ReactNode => {
    const suspended = <Suspense fallback={<ViewFallback />}>{node}</Suspense>;
    return isPreview ? <div className="knit-hover-doctype-root">{suspended}</div> : suspended;
  };

  if (viewMode === 'source' && !isPreview) {
    return (
      <Editor
        path={path}
        content={content}
        isDirty={isDirty}
        viewMode="source"
        readOnly={isReadOnly}
        initialLine={initialLine}
        onChange={handleChange}
        onSave={handleSave}
        onNavigateFile={onNavigateFile}
      />
    );
  }

  switch (docType) {
    case 'image':
      return wrapLazy(<ImageView path={path} compactChrome={isPreview} />);
    case 'kanban':
      return wrapLazy(
        <KanbanView
          activeFilePath={path}
          activeFileContent={content}
          onUpdateContent={handleUpdate}
          onOpenFile={(p) => openFile(p)}
          onSwitchToEditor={switchEditor}
          readOnly={isReadOnly}
          compactChrome={isPreview}
        />
      );
    case 'table':
      return wrapLazy(
        <TableView
          activeFilePath={path}
          activeFileContent={content}
          onUpdateContent={handleUpdate}
          onOpenFile={(p) => openFile(p)}
          onSwitchToEditor={switchEditor}
          readOnly={isReadOnly}
          compactChrome={isPreview}
        />
      );
    case 'calendar':
      return wrapLazy(
        <CalendarView
          activeFilePath={path}
          variant={isPreview ? 'modal' : 'page'}
          onOpenFile={(p, line, opts) => openFile(p, line, opts)}
          onSwitchToEditor={switchEditor}
          readOnly={isReadOnly}
          compactChrome={isPreview}
        />
      );
    case 'canvas':
      return wrapLazy(
        <CanvasView
          path={path}
          content={content}
          onUpdateContent={handleUpdate}
          onOpenFile={(p) => openFile(p)}
          onSwitchToEditor={switchEditor}
          readOnly={isReadOnly}
          compactChrome={isPreview}
        />
      );
    case 'slides':
      return wrapLazy(
        <SlidesView
          content={content}
          onSwitchToEditor={switchEditor}
          readOnly={isReadOnly}
          compactChrome={isPreview}
        />
      );
    case 'gallery':
      return wrapLazy(
        <GalleryView
          path={path}
          content={content}
          onOpenFile={(p) => openFile(p)}
          onSwitchToEditor={switchEditor}
          readOnly={isReadOnly}
          compactChrome={isPreview}
        />
      );
    case 'note':
      return isPreview ? (
        <div className="knit-hover-doctype-root">
          <Editor
            path={path}
            content={content}
            isDirty={isDirty}
            viewMode="visual"
            variant="preview"
            readOnly={isReadOnly}
            initialLine={initialLine}
            onChange={handleChange}
            onSave={handleSave}
            onNavigateFile={onNavigateFile ?? ((p) => openFile(p))}
          />
        </div>
      ) : (
        <Editor
          path={path}
          content={content}
          isDirty={isDirty}
          viewMode="visual"
          variant="page"
          readOnly={isReadOnly}
          initialLine={initialLine}
          onChange={handleChange}
          onSave={handleSave}
          onNavigateFile={onNavigateFile ?? ((p) => openFile(p))}
        />
      );
    default: {
      const _exhaustive: never = docType;
      return _exhaustive;
    }
  }
};
