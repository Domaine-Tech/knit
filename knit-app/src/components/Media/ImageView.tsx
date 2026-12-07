import React, { useEffect, useMemo, useState } from 'react';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { copyRelativePath, copyTextWithToast } from '../../utils/clipboardUtils';
import { buildPathCopyMenuItem, copyDebugJson, dumpDebugConsole } from '../../utils';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { contextMenu } from '../../stores/contextMenuStore';
import { vaultStore } from '../../stores/vaultStore';
import { useDebugMode, useRegisterDebugStats } from '../../hooks';
import type { ImageDebugReport } from '../../types';
import { ImageDebugHUD } from './ImageDebugHUD';

interface ImageViewProps {
  path: string;
  compactChrome?: boolean;
}

/**
 * Vue onglet dédiée aux médias du coffre (svg/png/…).
 * Affiche l'image via resolveAssetUrl — aucun binaire lu comme Markdown.
 */
export const ImageView: React.FC<ImageViewProps> = ({ path, compactChrome = false }) => {
  const [failed, setFailed] = useState(false);
  const [naturalWidth, setNaturalWidth] = useState<number | null>(null);
  const [naturalHeight, setNaturalHeight] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const { isDebugActive, toggleDebug } = useDebugMode();
  const fileName = path.replace(/\\/g, '/').split('/').pop() || path;
  const altBase = fileName.replace(/\.[^.]+$/, '') || fileName;
  const src = useMemo(() => resolveAssetUrl(path), [path]);
  const markdownLink = `![${altBase}](${path.replace(/\\/g, '/')})`;
  const extension = (fileName.includes('.') ? fileName.split('.').pop() : '') || '';

  useEffect(() => {
    setFailed(false);
    setNaturalWidth(null);
    setNaturalHeight(null);
    setZoom('fit');
  }, [path]);

  const imageDebugReport = useMemo((): ImageDebugReport => {
    return {
      path: path.replace(/\\/g, '/'),
      resolvedUrl: src,
      failed,
      naturalWidth,
      naturalHeight,
      extension: extension.toLowerCase(),
    };
  }, [path, src, failed, naturalWidth, naturalHeight, extension]);

  useRegisterDebugStats('image', imageDebugReport);

  const handleCopyMarkdown = () => {
    void copyTextWithToast(markdownLink, 'Lien Markdown copié', markdownLink);
  };

  const handleReveal = () => {
    void vaultStore.revealInExplorer(path);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const absPath = vaultStore.getAbsolutePath(path);
    contextMenu.show(e, [
      buildPathCopyMenuItem({
        relPath: path,
        absPath,
        name: fileName,
        nameChildLabel: 'Nom du fichier',
        markdownAlias: altBase,
        markdownAsImage: true,
      }),
      { id: 'div-img-1', divider: true },
      {
        id: 'reveal',
        label: 'Révéler dans l\'explorateur',
        icon: 'external-link',
        onClick: handleReveal,
      },
    ]);
  };

  return (
    <div className="knit-image-view" onContextMenu={handleContextMenu} style={{ position: 'relative' }}>
      {!compactChrome && (
        <div className="knit-image-view-toolbar">
        <div className="knit-image-view-meta">
          <DuotoneIcon name="image" size={14} style={{ color: 'var(--knit-primary)' }} />
          <div className="knit-image-view-titles">
            <span className="knit-image-view-name">
              {fileName}
              {isDebugActive && extension && (
                <span className="knit-debug-view-badge">.{extension}</span>
              )}
            </span>
            <span className="knit-image-view-path">
              {path.replace(/\\/g, '/')}
              {naturalWidth !== null && naturalHeight !== null && (
                <span style={{ marginLeft: 8, color: 'var(--knit-text-muted)' }}>
                  {naturalWidth} × {naturalHeight} px
                </span>
              )}
            </span>
          </div>
        </div>
        <div className="knit-image-view-actions">
          <button
            type="button"
            className="knit-btn"
            data-tooltip="Dézoomer"
            onClick={() => setZoom((z) => Math.max(0.2, Number(((z === 'fit' ? 1 : z) - 0.25).toFixed(2))))}
          >
            −
          </button>
          <button
            type="button"
            className="knit-btn"
            data-tooltip="Zoom 100%"
            onClick={() => setZoom(1)}
          >
            {zoom === 'fit' ? 'Ajusté' : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            type="button"
            className="knit-btn"
            data-tooltip="Zoomer"
            onClick={() => setZoom((z) => Math.min(4, Number(((z === 'fit' ? 1 : z) + 0.25).toFixed(2))))}
          >
            +
          </button>
          {zoom !== 'fit' && (
            <button
              type="button"
              className="knit-btn"
              data-tooltip="Ajuster à la fenêtre"
              onClick={() => setZoom('fit')}
            >
              Ajuster
            </button>
          )}
          <button
            type="button"
            className="knit-btn"
            data-tooltip="Copier ![légende](chemin)"
            onClick={handleCopyMarkdown}
          >
            <DuotoneIcon name="link" size={12} />
            <span>Lien MD</span>
          </button>
          <button
            type="button"
            className="knit-btn"
            data-tooltip="Copier le chemin relatif"
            onClick={() => void copyRelativePath(path)}
          >
            <DuotoneIcon name="clipboard" size={12} />
            <span>Chemin</span>
          </button>
          <button
            type="button"
            className="knit-btn"
            data-tooltip="Révéler dans l'explorateur"
            onClick={handleReveal}
          >
            <DuotoneIcon name="external-link" size={12} />
            <span>Explorer</span>
          </button>
        </div>
      </div>
      )}

      <div className="knit-image-view-stage">
        {failed ? (
          <div className="knit-image-view-fallback">
            <DuotoneIcon name="image" size={28} style={{ color: 'var(--knit-text-muted)' }} />
            <span className="knit-image-view-fallback-title">Image introuvable</span>
            <span className="knit-image-view-fallback-url">{path.replace(/\\/g, '/')}</span>
          </div>
        ) : (
          <img
            className="knit-image-view-img"
            src={src}
            alt={altBase}
            style={
              zoom !== 'fit' && naturalWidth
                ? {
                    width: Math.round(naturalWidth * zoom),
                    height: 'auto',
                    maxWidth: 'none',
                    maxHeight: 'none',
                  }
                : undefined
            }
            onError={() => {
              setFailed(true);
              setNaturalWidth(null);
              setNaturalHeight(null);
            }}
            onLoad={(e) => {
              setFailed(false);
              const img = e.currentTarget;
              setNaturalWidth(img.naturalWidth);
              setNaturalHeight(img.naturalHeight);
            }}
          />
        )}
      </div>

      {isDebugActive && (
        <ImageDebugHUD
          report={imageDebugReport}
          onCopyJson={() => {
            void copyDebugJson(imageDebugReport, 'Rapport Image copié', path.replace(/\\/g, '/'));
          }}
          onDumpConsole={() => {
            dumpDebugConsole('IMAGE', imageDebugReport);
          }}
          onClose={toggleDebug}
        />
      )}
    </div>
  );
};
