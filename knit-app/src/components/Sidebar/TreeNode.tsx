import React, { useState } from 'react';
import type { ConnectedPeerInfo, FileNode } from '../../types';
import { vaultStore } from '../../stores/vaultStore';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { contextMenu } from '../../stores/contextMenuStore';
import { tabStore } from '../../stores/tabStore';
import {
  buildConvertDocTypeMenuItem,
  buildCreateInFolderMenuItem,
  buildPathCopyMenuItem,
  docTypeDescription,
  docTypeToIconName,
  isMediaFilePath,
  isMiddleButton,
  preventMiddleCompass,
  resolveFileDocType,
} from '../../utils';

interface TreeNodeProps {
  node: FileNode;
  activePath: string | null;
  selectedPath?: string | null;
  selectedPaths?: Set<string>;
  collaborators?: ConnectedPeerInfo[];
  peerAvatarDataUrls?: Map<string, string>;
  onSelectTreeNode?: (path: string, isDir: boolean, name: string) => void;
  onToggleMultiSelect?: (path: string) => void;
  onSelectFile: (path: string, preview: boolean) => void;
  onMiddleClickFile: (path: string) => void;
  onRenameFile?: (path: string) => void;
  onDeletePath?: (path: string, isDir: boolean, name: string) => void;
  onMoveNode?: (srcPath: string, destPath: string) => void;
  depth?: number;
  defaultExpanded?: boolean;
  searchQuery?: string;
  /** Mode virtualisé : une seule ligne, pas de récursion enfants. */
  leafMode?: boolean;
  /** Ouverture contrôlée (leafMode). */
  controlledOpen?: boolean;
  onToggleOpen?: () => void;
}

// Surlignage discret et élégant des termes recherchés selon les tokens Knit
const HighlightedText: React.FC<{ text: string; query?: string }> = ({ text, query }) => {
  if (!query || !query.trim()) {
    return <>{text}</>;
  }

  const q = query.trim().toLowerCase();
  const lower = text.toLowerCase();
  const index = lower.indexOf(q);

  if (index === -1) {
    return <>{text}</>;
  }

  const before = text.slice(0, index);
  const match = text.slice(index, index + q.length);
  const after = text.slice(index + q.length);

  return (
    <>
      {before}
      <mark
        style={{
          backgroundColor: 'var(--knit-primary-alpha)',
          color: 'var(--knit-primary)',
          fontWeight: 700,
          borderRadius: 'var(--knit-radius-xs)',
          padding: '0 2px',
        }}
      >
        {match}
      </mark>
      <HighlightedText text={after} query={query} />
    </>
  );
};

export const TreeNode: React.FC<TreeNodeProps> = React.memo(({
  node,
  activePath,
  selectedPath,
  selectedPaths,
  collaborators = [],
  peerAvatarDataUrls,
  onSelectTreeNode,
  onToggleMultiSelect,
  onSelectFile,
  onMiddleClickFile,
  onRenameFile,
  onDeletePath,
  onMoveNode,
  depth = 0,
  defaultExpanded = false,
  searchQuery = '',
  leafMode = false,
  controlledOpen,
  onToggleOpen,
}) => {
  // Par défaut sur les gros coffres, les dossiers commencent FERMÉS
  // Sauf si un fichier/dossier actif ou sélectionné est un *descendant*
  // (pas le dossier lui-même — sinon focus+clic ouvre puis referme instantanément),
  // ou si "Déplier tout" est actif, ou si une recherche est en cours
  const isAncestorOfActive = Boolean(
    node.is_dir && (
      (activePath && activePath.startsWith(node.path + '/')) ||
      (selectedPath && selectedPath.startsWith(node.path + '/'))
    )
  );

  const isSearchActive = Boolean(searchQuery && searchQuery.trim().length > 0);
  const [isManualOpen, setIsManualOpen] = useState<boolean | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Déplié si l'utilisateur a explicitement cliqué, sinon auto : recherche active, "Déplier tout" ou parent de la note active
  const isOpen =
    leafMode && controlledOpen !== undefined
      ? controlledOpen
      : isManualOpen !== null
        ? isManualOpen
        : Boolean(defaultExpanded || isAncestorOfActive || isSearchActive);

  const toggleOpen = () => {
    if (leafMode && onToggleOpen) {
      onToggleOpen();
      return;
    }
    setIsManualOpen((prev) => {
      const currentlyOpen =
        prev !== null ? prev : Boolean(defaultExpanded || isAncestorOfActive || isSearchActive);
      return !currentlyOpen;
    });
  };

  const isSelected = Boolean(
    (selectedPaths && selectedPaths.size > 0 && selectedPaths.has(node.path)) ||
      (selectedPath ? node.path === selectedPath : !node.is_dir && node.path === activePath)
  );

  const handleMouseDown = preventMiddleCompass;

  const handleAuxClick = (e: React.MouseEvent) => {
    if (!node.is_dir && isMiddleButton(e)) {
      // Clic molette sur fichier -> ouvrir en nouvel onglet permanent en arrière-plan (une seule fois)
      e.preventDefault();
      e.stopPropagation();
      onMiddleClickFile(node.path);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && onToggleMultiSelect) {
      onToggleMultiSelect(node.path);
      return;
    }
    onSelectTreeNode?.(node.path, node.is_dir, node.name);
    if (node.is_dir) {
      toggleOpen();
    } else {
      // Simple clic -> aperçu
      onSelectFile(node.path, true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Si la touche Suppr / Delete (ou Cmd/Ctrl+Backspace) est pressée
    if (e.key === 'Delete' || ((e.metaKey || e.ctrlKey) && e.key === 'Backspace')) {
      e.preventDefault();
      e.stopPropagation();
      if (onDeletePath) {
        onDeletePath(node.path, node.is_dir, node.name);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (node.is_dir) {
        toggleOpen();
      } else {
        onSelectFile(node.path, false);
      }
    } else if (e.key === 'F2') {
      e.preventDefault();
      e.stopPropagation();
      if (onRenameFile) {
        onRenameFile(node.path);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!node.is_dir) {
      // Double clic -> permanent
      onSelectFile(node.path, false);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onSelectTreeNode?.(node.path, node.is_dir, node.name);

    const absPath = vaultStore.getAbsolutePath(node.path);

    if (node.is_dir) {
      contextMenu.show(e, [
        {
          id: 'toggle-dir',
          label: isOpen ? 'Replier le dossier' : 'Déplier le dossier',
          icon: isOpen ? 'chevron-down' : 'chevron-right',
          onClick: () => toggleOpen(),
        },
        { id: 'div-dir-1', divider: true },
        buildCreateInFolderMenuItem({
          parentDir: node.path,
          onCreated: (relPath, kind) => {
            if (leafMode && onToggleOpen && !isOpen) onToggleOpen();
            else setIsManualOpen(true);
            if (kind !== 'dir') {
              onSelectFile(relPath, false);
            }
          },
        }),
        { id: 'div-dir-2', divider: true },
        {
          id: 'rename-dir',
          label: 'Renommer / Déplacer le dossier...',
          icon: 'clipboard' as const,
          shortcut: 'F2',
          onClick: () => {
            if (onRenameFile) onRenameFile(node.path);
          },
        },
        {
          id: 'reveal-dir',
          label: "Révéler dans l'explorateur",
          icon: 'external-link',
          onClick: () => {
            vaultStore.revealInExplorer(node.path);
          },
        },
        { id: 'div-dir-3', divider: true },
        buildPathCopyMenuItem({
          relPath: node.path,
          absPath,
          name: node.name,
          nameLabel: 'Copier le nom du dossier',
          nameChildLabel: 'Nom du dossier',
          includeMarkdownLink: false,
          idPrefix: 'copy-dir-',
        }),
        { id: 'div-dir-delete', divider: true },
        {
          id: 'delete-dir',
          label: 'Supprimer le dossier...',
          icon: 'trash',
          shortcut: 'Suppr',
          danger: true,
          onClick: () => {
            if (onDeletePath) onDeletePath(node.path, true, node.name);
          },
        },
      ]);
    } else {
      const isMedia = isMediaFilePath(node.path);
      const openTab =
        tabStore.tabs.find((t) => t.path === node.path) ||
        tabStore.group2Tabs.find((t) => t.path === node.path);
      const docType = resolveFileDocType(node.path, openTab?.docType, vaultStore.getDocType(node.path));
      const iconName = docTypeToIconName(docType);

      contextMenu.show(e, [
        {
          id: 'open-file',
          label: 'Ouvrir',
          icon: iconName,
          onClick: () => onSelectFile(node.path, false),
        },
        {
          id: 'open-tab-bg',
          label: 'Ouvrir dans un nouvel onglet',
          icon: 'external-link',
          onClick: () => onMiddleClickFile(node.path),
        },
        ...(!isMedia
          ? [
              {
                id: 'toggle-pin',
                label: vaultStore.isPinned(node.path) ? 'Détacher des favoris' : 'Épingler aux favoris',
                icon: 'pin' as const,
                onClick: () => vaultStore.togglePinNote(node.path),
              },
              { id: 'div-file-1', divider: true },
              buildConvertDocTypeMenuItem(node.path, docType),
              { id: 'div-file-convert', divider: true },
            ]
          : [{ id: 'div-file-1', divider: true }]),
        {
          id: 'rename-file',
          label: 'Renommer / Déplacer...',
          icon: 'clipboard' as const,
          shortcut: 'F2',
          onClick: () => {
            if (onRenameFile) onRenameFile(node.path);
          },
        },
        {
          id: 'reveal-file',
          label: "Révéler dans l'explorateur",
          icon: 'external-link',
          onClick: () => {
            vaultStore.revealInExplorer(node.path);
          },
        },
        { id: 'div-file-2', divider: true },
        buildPathCopyMenuItem({
          relPath: node.path,
          absPath,
          name: node.name,
          nameChildLabel: 'Nom du fichier',
          markdownAlias: node.name,
          markdownAsImage: isMedia,
        }),
        { id: 'div-file-delete', divider: true },
        {
          id: 'delete-file',
          label: isMedia ? 'Supprimer le média...' : 'Supprimer la note...',
          icon: 'trash',
          shortcut: 'Suppr',
          danger: true,
          onClick: () => {
            if (onDeletePath) onDeletePath(node.path, false, node.name);
          },
        },
      ]);
    }
  };

  return (
    <div>
      <div
        tabIndex={0}
        role="treeitem"
        data-tree-path={node.path}
        aria-selected={isSelected}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onMouseDown={handleMouseDown}
        onAuxClick={handleAuxClick}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', node.path);
          e.dataTransfer.setData('application/knit-file', node.path);
          e.dataTransfer.effectAllowed = 'copyMove';
        }}
        onDragOver={(e) => {
          if (!node.is_dir || !onMoveNode) return;
          if (e.dataTransfer.types.includes('application/knit-file')) {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'move';
            if (!isDragOver) setIsDragOver(true);
          }
        }}
        onDragLeave={() => {
          if (isDragOver) setIsDragOver(false);
        }}
        onDrop={(e) => {
          if (!node.is_dir || !onMoveNode) return;
          setIsDragOver(false);
          const src = e.dataTransfer.getData('application/knit-file');
          if (!src || src === node.path || node.path.startsWith(src + '/')) return;
          e.preventDefault();
          e.stopPropagation();
          const baseName = src.split('/').pop();
          if (!baseName) return;
          const dest = `${node.path}/${baseName}`;
          if (dest !== src) onMoveNode(src, dest);
        }}
        onFocus={() => onSelectTreeNode?.(node.path, node.is_dir, node.name)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          paddingLeft: depth * 14 + 10,
          borderRadius: 'var(--knit-radius-sm)',
          cursor: 'pointer',
          outline: 'none',
          backgroundColor: isDragOver
            ? 'var(--knit-primary-alpha)'
            : isSelected
              ? 'var(--knit-primary-alpha)'
              : 'transparent',
          boxShadow: isDragOver
            ? 'inset 0 0 0 1px var(--knit-primary)'
            : isSelected
              ? 'inset 0 0 0 1px var(--knit-primary-alpha)'
              : 'none',
          color: isSelected
            ? 'var(--knit-primary)'
            : 'var(--knit-text)',
          fontWeight: isSelected ? 600 : 400,
          fontSize: 13,
          transition: 'background var(--knit-transition-fast)',
          userSelect: 'none',
        }}
        onMouseEnter={(e) => {
          if (!isSelected) {
            e.currentTarget.style.backgroundColor = 'var(--knit-surface-hover)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isSelected) {
            e.currentTarget.style.backgroundColor = 'transparent';
          }
        }}
      >
        {node.is_dir ? (
          <>
            <DuotoneIcon
              name={isOpen ? 'chevron-down' : 'chevron-right'}
              size={12}
              style={{ color: 'var(--knit-text-muted)' }}
            />
            <DuotoneIcon name={isOpen ? 'folder-open' : 'folder'} size={15} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <HighlightedText text={node.name} query={searchQuery} />
            </span>
          </>
        ) : (
          <>
            <span style={{ width: 12 }} />
            {(() => {
              const openTab =
                tabStore.tabs.find((t) => t.path === node.path) ||
                tabStore.group2Tabs.find((t) => t.path === node.path);
              const docType = resolveFileDocType(node.path, openTab?.docType, vaultStore.getDocType(node.path));
              const iconName = docTypeToIconName(docType);

              return (
                <span style={{ display: 'inline-flex', alignItems: 'center' }} data-tooltip={docTypeDescription(docType)}>
                  <DuotoneIcon
                    name={iconName}
                    size={14}
                    style={iconName !== 'file-markdown' ? { color: 'var(--knit-primary)' } : undefined}
                  />
                </span>
              );
            })()}
            {vaultStore.isPinned(node.path) && (
              <span style={{ display: 'inline-flex', alignItems: 'center' }} data-tooltip="Note épinglée aux favoris">
                <DuotoneIcon name="pin" size={11} style={{ color: 'var(--knit-primary)' }} />
              </span>
            )}
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
              <HighlightedText text={node.name} query={searchQuery} />
            </span>
            {collaborators.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginLeft: 'auto', flexShrink: 0 }}>
                {collaborators.slice(0, 2).map((collab) => {
                  const avatarUrl = peerAvatarDataUrls?.get(collab.peer_id);
                    return avatarUrl ? (
                      <img
                        key={collab.peer_id}
                        src={avatarUrl}
                        alt={collab.display_name}
                        data-tooltip={`${collab.display_name} — rejoindre le curseur`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectFile(node.path, false);
                          window.dispatchEvent(
                            new CustomEvent('knit-teleport-to-peer', {
                              detail: { path: node.path, peerId: collab.peer_id },
                            })
                          );
                        }}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: '1px solid var(--knit-border)',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                          cursor: 'pointer',
                        }}
                      />
                    ) : (
                      <div
                        key={collab.peer_id}
                        data-tooltip={`${collab.display_name} — rejoindre le curseur`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectFile(node.path, false);
                          window.dispatchEvent(
                            new CustomEvent('knit-teleport-to-peer', {
                              detail: { path: node.path, peerId: collab.peer_id },
                            })
                          );
                        }}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          backgroundColor: collab.color_hex,
                          color: '#FFFFFF',
                          fontSize: 9,
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                          cursor: 'pointer',
                        }}
                      >
                        {collab.initials}
                      </div>
                    );
                  })}
                  {collaborators.length > 2 && (
                    <div
                      data-tooltip={collaborators
                        .slice(2)
                        .map((c) => c.display_name)
                        .join(', ')}
                      style={{
                        fontSize: 9,
                        fontWeight: 600,
                        color: 'var(--knit-text-muted)',
                        backgroundColor: 'var(--knit-surface-hover)',
                        borderRadius: 'var(--knit-radius-xs)',
                        padding: '1px 4px',
                        cursor: 'default',
                      }}
                    >
                      +{collaborators.length - 2}
                    </div>
                  )}
                </div>
              )}
          </>
        )}
      </div>

      {!leafMode && node.is_dir && isOpen && node.children && (
        <div>
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              activePath={activePath}
              selectedPath={selectedPath}
              onSelectTreeNode={onSelectTreeNode}
              onSelectFile={onSelectFile}
              onMiddleClickFile={onMiddleClickFile}
              onRenameFile={onRenameFile}
              onDeletePath={onDeletePath}
              depth={depth + 1}
              defaultExpanded={defaultExpanded}
              searchQuery={searchQuery}
            />
          ))}
        </div>
      )}
    </div>
  );
});
