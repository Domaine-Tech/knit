import React, { useEffect } from 'react';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import type { IconName } from '../../types';

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  icon?: IconName;
  headerExtra?: React.ReactNode;
  width?: number | string;
  maxWidth?: string;
  maxHeight?: string;
  zIndex?: React.CSSProperties['zIndex'];
  ariaLabel?: string;
  nested?: boolean;
  disableClose?: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
  bodyPadding?: React.CSSProperties['padding'];
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Coque modale unifiée Knit : backdrop sobre, fermeture Escape + clic extérieur sûr (onMouseDown), ARIA.
 */
export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  icon,
  headerExtra,
  width = 520,
  maxWidth = '92vw',
  maxHeight = '86vh',
  zIndex = 'var(--knit-z-modal)',
  ariaLabel,
  nested = false,
  disableClose = false,
  onContextMenu,
  bodyPadding = 0,
  footer,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose, disableClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || (typeof title === 'string' ? title : undefined)}
      data-knit-nested-modal={nested ? 'true' : undefined}
      onMouseDown={(e) => {
        if (e.button === 1) e.preventDefault();
        if (e.target === e.currentTarget && !disableClose) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        animation: 'fadeIn 120ms ease-out',
      }}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        onContextMenu={onContextMenu}
        style={{
          width,
          maxWidth,
          maxHeight,
          backgroundColor: 'var(--knit-surface)',
          border: '1px solid var(--knit-border)',
          borderRadius: 'var(--knit-radius-lg)',
          boxShadow: 'var(--knit-shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {title !== undefined && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '14px 18px',
              borderBottom: '1px solid var(--knit-border)',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              {icon && <DuotoneIcon name={icon} size={18} style={{ color: 'var(--knit-primary)', flexShrink: 0 }} />}
              <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--knit-text)' }}>{title}</span>
              {headerExtra}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={disableClose}
              aria-label="Fermer"
              data-tooltip="Fermer (Échap)"
              className="knit-btn knit-btn-icon"
            >
              <DuotoneIcon name="x" size={16} />
            </button>
          </div>
        )}

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: bodyPadding }}>
          {children}
        </div>

        {footer && (
          <div
            style={{
              padding: '12px 18px',
              borderTop: '1px solid var(--knit-border)',
              backgroundColor: 'var(--knit-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 8,
              flexShrink: 0,
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
