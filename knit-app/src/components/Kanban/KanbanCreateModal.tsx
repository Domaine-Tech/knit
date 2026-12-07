import React from 'react';
import { KnitSelect } from '../Form/KnitSelect';
import { ModalShell } from '../Common/ModalShell';

interface KanbanCreateModalProps {
  name: string;
  folder: string;
  onNameChange: (value: string) => void;
  onFolderChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const KanbanCreateModal: React.FC<KanbanCreateModalProps> = ({
  name,
  folder,
  onNameChange,
  onFolderChange,
  onSubmit,
  onClose,
}) => {
  return (
    <ModalShell
      isOpen
      onClose={onClose}
      title="Nouveau tableau Kanban"
      icon="kanban"
      width={440}
      bodyPadding="18px 22px"
    >
      <p style={{ margin: '0 0 16px', fontSize: 12, color: 'var(--knit-text-muted)', lineHeight: 1.5 }}>
        Créez un fichier Markdown dédié pour gérer un projet, vos tâches personnelles ou celles de votre équipe.
      </p>
        <form onSubmit={onSubmit}>
          <div style={{ marginBottom: 12 }}>
            <label className="knit-label" style={{ marginBottom: 4, display: 'block' }}>
              Titre du tableau :
            </label>
            <input
              autoFocus
              className="knit-input"
              type="text"
              placeholder="Ex: Kanban Projet Refonte, Kanban Perso..."
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              style={{ width: '100%', fontSize: 13 }}
            />
          </div>
          <div style={{ marginBottom: 18 }}>
            <label className="knit-label" style={{ marginBottom: 4, display: 'block' }}>
              Dossier de destination :
            </label>
            <KnitSelect
              value={folder}
              onChange={onFolderChange}
              aria-label="Dossier de destination"
              style={{ width: '100%', fontSize: 12 }}
              options={[
                { value: 'projet', label: 'projet/' },
                { value: 'perso', label: 'perso/' },
                { value: 'equipe', label: 'equipe/' },
                { value: '', label: '(Racine du coffre)' },
              ]}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="knit-btn" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="knit-btn knit-btn-primary" disabled={!name.trim()}>
              Créer le tableau Kanban
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
