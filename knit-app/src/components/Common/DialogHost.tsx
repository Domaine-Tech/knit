import React, { useEffect, useState } from 'react';
import { dialog, type ActiveDialog } from '../../stores/dialogStore';
import { ModalShell } from './ModalShell';

/**
 * Hôte global des modales de saisie et confirmation (zéro window.prompt / window.confirm).
 */
export const DialogHost: React.FC = () => {
  const [active, setActive] = useState<ActiveDialog | null>(dialog.current);
  const [inputVal, setInputVal] = useState('');

  useEffect(() => {
    return dialog.subscribe(() => {
      const next = dialog.current;
      setActive(next);
      if (next?.kind === 'prompt') {
        setInputVal(next.defaultValue ?? '');
      }
    });
  }, []);

  if (!active) return null;

  if (active.kind === 'prompt') {
    const cancel = () => dialog.finishPrompt(null);
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = inputVal.trim();
      dialog.finishPrompt(trimmed || null);
    };

    return (
      <ModalShell
        isOpen
        onClose={cancel}
        title={active.title}
        icon="edit"
        width={420}
        zIndex="var(--knit-z-modal-nested)"
        nested
        bodyPadding="16px 18px"
      >
        {active.message && (
          <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--knit-text-secondary)', lineHeight: 1.5 }}>
            {active.message}
          </p>
        )}
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input
            autoFocus
            type="text"
            className="knit-input"
            value={inputVal}
            placeholder={active.placeholder}
            onChange={(e) => setInputVal(e.target.value)}
            style={{ width: '100%', fontSize: 13 }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="knit-btn" onClick={cancel}>
              {active.cancelLabel || 'Annuler'}
            </button>
            <button type="submit" className="knit-btn knit-btn-solid" disabled={!inputVal.trim()}>
              {active.confirmLabel || 'Valider'}
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  const cancel = () => dialog.finishConfirm(false);
  return (
    <ModalShell
      isOpen
      onClose={cancel}
      title={active.title}
      icon={active.danger ? 'warning' : 'info'}
      width={420}
      zIndex="var(--knit-z-modal-nested)"
      nested
      bodyPadding="16px 18px"
      footer={
        <>
          <button type="button" className="knit-btn" onClick={cancel}>
            {active.cancelLabel || 'Annuler'}
          </button>
          <button
            type="button"
            autoFocus
            className={active.danger ? 'knit-btn knit-btn-danger' : 'knit-btn knit-btn-solid'}
            onClick={() => dialog.finishConfirm(true)}
          >
            {active.confirmLabel || 'Confirmer'}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, fontSize: 13, color: 'var(--knit-text)', lineHeight: 1.5 }}>
        {active.message}
      </p>
    </ModalShell>
  );
};
