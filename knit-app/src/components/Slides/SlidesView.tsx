import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { countSlideSeparators, renderSlideHtml, splitSlides } from '../../utils/slidesUtils';
import { copyDebugJson, dumpDebugConsole } from '../../utils';
import { useDebugMode, useRegisterDebugStats } from '../../hooks';
import type { SlidesDebugReport } from '../../types';
import { DocViewChrome } from '../Workspace/DocViewChrome';
import { SlidesDebugHUD } from './SlidesDebugHUD';

interface SlidesViewProps {
  content: string;
  onSwitchToEditor?: () => void;
  /** Mode lecture (Zen / Hover) : lecture seule (navigation slides OK). */
  readOnly?: boolean;
  /** Hover Preview uniquement : masquer la toolbar. */
  compactChrome?: boolean;
}

export const SlidesView: React.FC<SlidesViewProps> = ({
  content,
  onSwitchToEditor,
  readOnly = false,
  compactChrome = false,
}) => {
  const slides = useMemo(() => splitSlides(content), [content]);
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [isGridOpen, setIsGridOpen] = useState(false);
  const { isDebugActive, toggleDebug } = useDebugMode();

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + delta)));
    },
    [slides.length]
  );

  useEffect(() => {
    if (compactChrome) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;

      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        go(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        go(-1);
      } else if (e.key === 'Escape' && isGridOpen) {
        e.preventDefault();
        setIsGridOpen(false);
      } else if (e.key === 'Escape' && fullscreen) {
        e.preventDefault();
        e.stopPropagation();
        setFullscreen(false);
      } else if (e.key === 'g' || e.key === 'G') {
        setIsGridOpen((g) => !g);
      } else if (e.key === 'f' || e.key === 'F') {
        setFullscreen((f) => !f);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, fullscreen, isGridOpen, compactChrome]);

  useEffect(() => {
    setIndex((prev) => Math.min(prev, Math.max(0, slides.length - 1)));
  }, [slides.length]);

  const current = slides[index] || '';
  const separatorsCount = useMemo(() => countSlideSeparators(content), [content]);

  const slidesDebugReport = useMemo((): SlidesDebugReport => {
    return {
      slidesCount: slides.length,
      index,
      currentChars: current.length,
      fullscreen,
      separatorsCount,
    };
  }, [slides.length, index, current.length, fullscreen, separatorsCount]);

  useRegisterDebugStats('slides', slidesDebugReport);

  return (
    <div
      className={readOnly ? 'knit-view-readonly' : undefined}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
        background: fullscreen ? '#111' : 'var(--knit-bg)',
        color: fullscreen ? '#f5f5f5' : 'var(--knit-text)',
        position: fullscreen ? 'fixed' : 'relative',
        inset: fullscreen ? 0 : undefined,
        zIndex: fullscreen ? 'var(--knit-z-fullscreen)' : undefined,
      }}
    >
      <DocViewChrome
        icon="slides"
        title="Diaporama"
        compactChrome={compactChrome}
        onSwitchToEditor={onSwitchToEditor}
        subtitle={
          <span style={{ fontSize: 12, color: 'var(--knit-text-muted)' }}>
            {slides.length === 0 ? '0' : index + 1} / {slides.length}
            {isDebugActive && (
              <span className="knit-debug-view-badge" style={{ marginLeft: 6 }}>
                {current.length} car.
              </span>
            )}
          </span>
        }
        trailing={
          <>
            <button type="button" className="knit-btn" onClick={() => go(-1)} data-tooltip="Précédent">
              <DuotoneIcon name="chevron-left" size={14} />
            </button>
            <button type="button" className="knit-btn" onClick={() => go(1)} data-tooltip="Suivant">
              <DuotoneIcon name="chevron-right" size={14} />
            </button>
            <button
              type="button"
              className={`knit-btn ${isGridOpen ? 'knit-btn-primary' : ''}`}
              onClick={() => setIsGridOpen((g) => !g)}
              data-tooltip="Vue grille des diapositives (G)"
              style={{ fontSize: 11 }}
            >
              Grille
            </button>
            <button
              type="button"
              className="knit-btn"
              onClick={() => setFullscreen((f) => !f)}
              data-tooltip="Plein écran (F)"
              style={{ fontSize: 11 }}
            >
              {fullscreen ? 'Quitter' : 'Plein écran'}
            </button>
          </>
        }
      />

      {!compactChrome && slides.length > 0 && (
        <div
          style={{
            height: 3,
            width: '100%',
            backgroundColor: 'var(--knit-border)',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${Math.round(((index + 1) / slides.length) * 100)}%`,
              backgroundColor: 'var(--knit-primary)',
              transition: 'width 160ms ease',
            }}
          />
        </div>
      )}

      {isGridOpen ? (
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: 20,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: 14,
            alignContent: 'start',
          }}
        >
          {slides.map((slideMd, idx) => {
            const active = idx === index;
            const firstLine =
              slideMd
                .split('\n')
                .map((l) => l.replace(/^#+\s*/, '').trim())
                .find(Boolean) || `Diapositive ${idx + 1}`;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setIndex(idx);
                  setIsGridOpen(false);
                }}
                style={{
                  textAlign: 'left',
                  padding: 12,
                  borderRadius: 'var(--knit-radius-md)',
                  border: active ? '2px solid var(--knit-primary)' : '1px solid var(--knit-border)',
                  backgroundColor: 'var(--knit-surface)',
                  color: 'inherit',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--knit-primary)' }}>
                  #{idx + 1}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {firstLine}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--knit-text-muted)',
                    maxHeight: 42,
                    overflow: 'hidden',
                  }}
                >
                  {slideMd.slice(0, 120)}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: fullscreen ? 48 : 32,
            overflow: 'auto',
          }}
          onClick={(e) => {
            if ((window.getSelection()?.toString() || '').length > 0) return;
            if ((e.target as HTMLElement | null)?.closest('a, button, input, code, pre')) return;
            go(1);
          }}
        >
          {slides.length === 0 ? (
            <p style={{ color: 'var(--knit-text-muted)' }}>
              Aucune diapositive. Séparez le contenu par des lignes <code>---</code>.
            </p>
          ) : (
            <div
              style={{
                maxWidth: 880,
                width: '100%',
                fontSize: fullscreen ? 28 : 20,
                lineHeight: 1.45,
              }}
              dangerouslySetInnerHTML={{ __html: renderSlideHtml(current) }}
            />
          )}
        </div>
      )}

      {isDebugActive && (
        <SlidesDebugHUD
          report={slidesDebugReport}
          onCopyJson={() => {
            void copyDebugJson(
              slidesDebugReport,
              'Rapport Diaporama copié',
              `${slides.length} diapo(s).`
            );
          }}
          onDumpConsole={() => {
            dumpDebugConsole('SLIDES', slidesDebugReport, current);
          }}
          onClose={toggleDebug}
        />
      )}
    </div>
  );
};
