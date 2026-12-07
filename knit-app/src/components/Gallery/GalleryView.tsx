import React, { useEffect, useMemo, useState } from 'react';
import { vaultStore } from '../../stores/vaultStore';
import { resolveAssetUrl } from '../../utils/assetUrl';
import {
  copyDebugJson,
  dumpDebugConsole,
  fileStem,
  parseGalleryItems,
  parseSimpleFrontmatter,
} from '../../utils';
import { useDebugMode, useDelayedHoverPreview, useRegisterDebugStats } from '../../hooks';
import type { GalleryDebugReport } from '../../types';
import { GalleryDebugHUD } from './GalleryDebugHUD';
import { DocViewChrome } from '../Workspace/DocViewChrome';
import { KnitSelect } from '../Form/KnitSelect';

interface GalleryViewProps {
  path: string;
  content: string;
  onOpenFile: (path: string) => void;
  onSwitchToEditor?: () => void;
  /** Mode lecture (Zen / Hover). */
  readOnly?: boolean;
  /** Hover Preview uniquement : masquer le header. */
  compactChrome?: boolean;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  path,
  content,
  onOpenFile,
  onSwitchToEditor,
  readOnly = false,
  compactChrome = false,
}) => {
  const { isDebugActive, toggleDebug } = useDebugMode();
  const hoverPreview = useDelayedHoverPreview(200);
  const [indexTick, setIndexTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'status'>('default');

  useEffect(() => {
    return vaultStore.subscribeFrontmatterIndex(() => {
      setIndexTick((t) => t + 1);
    });
  }, []);

  const { cards, source } = useMemo(
    () => parseGalleryItems(content, path, vaultStore.listIndexedFiles('', 'title', 200)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content, path, indexTick]
  );
  const fm = useMemo(() => parseSimpleFrontmatter(content).fields, [content]);
  const title = fm.title || fm.titre || fileStem(path) || 'Galerie';

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of cards) {
      for (const t of c.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [cards]);

  const uniqueTags = allTags.length;

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = cards.filter((c) => {
      if (selectedTag && !c.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = `${c.title} ${c.path} ${c.tags.join(' ')} ${c.status || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }));
    }
    if (sortBy === 'status') {
      return [...list].sort((a, b) => (a.status || '').localeCompare(b.status || '', 'fr'));
    }
    return list;
  }, [cards, searchQuery, selectedTag, sortBy]);

  const galleryDebugReport = useMemo((): GalleryDebugReport => {
    return {
      path,
      cardsCount: cards.length,
      source,
      uniqueTags,
    };
  }, [path, cards.length, source, uniqueTags]);

  useRegisterDebugStats('gallery', galleryDebugReport);

  return (
    <div
      className={readOnly ? 'knit-view-readonly' : undefined}
      style={{
        position: 'relative',
        flex: compactChrome ? 'none' : 1,
        display: 'flex',
        flexDirection: 'column',
        height: compactChrome ? 'auto' : '100%',
        minHeight: 0,
        overflow: compactChrome ? 'visible' : 'hidden',
      }}
    >
      <DocViewChrome
        icon="gallery"
        title={title}
        compactChrome={compactChrome}
        onSwitchToEditor={onSwitchToEditor}
        subtitle={
          <span style={{ fontSize: 11, color: 'var(--knit-text-muted)' }}>
            {filteredCards.length} / {cards.length} carte(s)
          </span>
        }
        trailing={
          !compactChrome ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="text"
                className="knit-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrer…"
                style={{ width: 130, height: 24, fontSize: 11 }}
              />
              {allTags.length > 0 && (
                <KnitSelect
                  style={{ height: 24, fontSize: 11, minWidth: 110 }}
                  value={selectedTag}
                  onChange={setSelectedTag}
                  options={[
                    { value: '', label: 'Tous les tags' },
                    ...allTags.map((t) => ({ value: t, label: `#${t}` })),
                  ]}
                />
              )}
              <KnitSelect
                style={{ height: 24, fontSize: 11, minWidth: 115 }}
                value={sortBy}
                onChange={(v: string) => setSortBy(v as 'default' | 'title' | 'status')}
                options={[
                  { value: 'default', label: 'Ordre source' },
                  { value: 'title', label: 'Titre A → Z' },
                  { value: 'status', label: 'Statut' },
                ]}
              />
            </div>
          ) : undefined
        }
      />

      <div
        style={{
          flex: compactChrome ? 'none' : 1,
          minHeight: compactChrome ? undefined : 0,
          overflow: compactChrome ? 'visible' : 'auto',
          padding: compactChrome ? 8 : 16,
          display: 'grid',
          gridTemplateColumns: compactChrome
            ? 'repeat(auto-fill, minmax(100px, 1fr))'
            : 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: compactChrome ? 8 : 12,
          alignContent: 'start',
        }}
      >
        {filteredCards.length === 0 && (
          <p style={{ color: 'var(--knit-text-muted)', fontSize: 13 }}>
            {cards.length === 0
              ? 'Ajoutez des WikiLinks, images assets/ ou des notes indexées pour peupler la galerie.'
              : 'Aucune carte ne correspond aux filtres actifs.'}
          </p>
        )}
        {filteredCards.map((card, i) => {
          const isImageCard = Boolean(card.banner && card.tags.includes('image'));
          const canHoverPreview = !isImageCard && card.path.endsWith('.md');
          return (
            <button
              key={`${card.path}-${i}`}
              type="button"
              onMouseEnter={(e) => {
                if (!canHoverPreview) return;
                hoverPreview.schedule(card.path, e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (!canHoverPreview) return;
                hoverPreview.schedule(card.path, e.clientX, e.clientY);
              }}
              onMouseLeave={() => hoverPreview.cancel()}
              onClick={() => {
                hoverPreview.cancel(true);
                onOpenFile(card.path);
              }}
              style={{
                textAlign: 'left',
                border: '1px solid var(--knit-border)',
                borderRadius: 'var(--knit-radius-md)',
                background: 'var(--knit-surface)',
                boxShadow: 'var(--knit-shadow-xs)',
                padding: 0,
                overflow: 'hidden',
                cursor: 'pointer',
                color: 'inherit',
                transition:
                  'border-color var(--knit-duration-fast), box-shadow var(--knit-duration-fast)',
              }}
            >
              <div
                style={{
                  height: compactChrome ? 56 : 100,
                  background: card.banner
                    ? `center/cover no-repeat url("${resolveAssetUrl(card.banner)}")`
                    : 'linear-gradient(135deg, color-mix(in srgb, var(--knit-primary) 25%, transparent), var(--knit-surface-hover))',
                }}
              />
              <div style={{ padding: compactChrome ? '6px 8px' : '10px 12px' }}>
                <div
                  style={{
                    fontSize: compactChrome ? 11 : 13,
                    fontWeight: 600,
                    marginBottom: compactChrome ? 4 : 6,
                  }}
                >
                  {card.title}
                  {isDebugActive && (
                    <span className="knit-debug-view-badge">#{i}</span>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {card.status && (
                    <span
                      style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: 'var(--knit-primary-alpha)',
                        color: 'var(--knit-primary)',
                      }}
                    >
                      {card.status}
                    </span>
                  )}
                  {card.tags.slice(0, 4).map((t) => (
                    <span
                      key={t}
                      style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: 'var(--knit-surface-hover)',
                        color: 'var(--knit-text-secondary)',
                      }}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {isDebugActive && (
        <GalleryDebugHUD
          report={galleryDebugReport}
          onCopyJson={() => {
            void copyDebugJson(
              { report: galleryDebugReport, cards },
              'Rapport Galerie copié',
              `${cards.length} carte(s).`
            );
          }}
          onDumpConsole={() => {
            dumpDebugConsole('GALLERY', galleryDebugReport, cards);
          }}
          onClose={toggleDebug}
        />
      )}
    </div>
  );
};
