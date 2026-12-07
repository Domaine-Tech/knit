import React, { useState } from 'react';
import { KnitSelect } from '../Form/KnitSelect';
import { ModalShell } from '../Common/ModalShell';
import type { KnitSelectOption } from '../../types';

interface QuickAddEventModalProps {
  initialDate: string;
  defaultRelPath: string;
  collaborators?: string[];
  onClose: () => void;
  onCreated: (event: {
    title: string;
    date: string;
    startTime?: string | null;
    endTime?: string | null;
    assignee?: string | null;
    priority?: 'p1' | 'p2' | 'p3' | null;
    targetPath: string;
  }) => Promise<void>;
}

export const QuickAddEventModal: React.FC<QuickAddEventModalProps> = ({
  initialDate,
  defaultRelPath,
  collaborators = [],
  onClose,
  onCreated,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [priority, setPriority] = useState<string>('none');
  const [assignee, setAssignee] = useState<string>('vault');
  const [targetPath, setTargetPath] = useState(defaultRelPath || `journal/${initialDate}.md`);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const priorityOptions: KnitSelectOption[] = [
    { value: 'none', label: 'Aucune priorité' },
    { value: 'p1', label: '!p1 — Haute / Urgente' },
    { value: 'p2', label: '!p2 — Moyenne' },
    { value: 'p3', label: '!p3 — Normale / Basse' },
  ];

  const assigneeOptions: KnitSelectOption[] = [
    { value: 'vault', label: '@vault (Tout le coffre)' },
    ...collaborators.map((c) => ({ value: c, label: `@${c}` })),
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    setIsSubmitting(true);
    try {
      await onCreated({
        title: title.trim(),
        date,
        startTime: startTime.trim() || null,
        endTime: endTime.trim() || null,
        assignee: assignee === 'vault' ? 'vault' : assignee.trim() || null,
        priority: priority === 'none' ? null : (priority as 'p1' | 'p2' | 'p3'),
        targetPath: targetPath.trim() || defaultRelPath,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      title="Planifier une tâche ou événement"
      icon="calendar"
      width={440}
      zIndex="var(--knit-z-modal-nested)"
      nested
      bodyPadding={20}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="knit-label" style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>
              Titre de l'événement / tâche :
            </label>
            <input
              type="text"
              autoFocus
              className="knit-input"
              placeholder="Ex: Réunion de synchronisation, Finaliser maquettes..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ width: '100%', fontSize: 13 }}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 8 }}>
            <div>
              <label className="knit-label" style={{ display: 'block', marginBottom: 4, fontSize: 11 }}>
                Date :
              </label>
              <input
                type="date"
                className="knit-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{ width: '100%', fontSize: 12 }}
                required
              />
            </div>
            <div>
              <label className="knit-label" style={{ display: 'block', marginBottom: 4, fontSize: 11 }}>
                Début (HH:mm) :
              </label>
              <input
                type="time"
                className="knit-input"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                style={{ width: '100%', fontSize: 12 }}
              />
            </div>
            <div>
              <label className="knit-label" style={{ display: 'block', marginBottom: 4, fontSize: 11 }}>
                Fin (HH:mm) :
              </label>
              <input
                type="time"
                className="knit-input"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                style={{ width: '100%', fontSize: 12 }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label className="knit-label" style={{ display: 'block', marginBottom: 4, fontSize: 11 }}>
                Priorité :
              </label>
              <KnitSelect
                value={priority}
                options={priorityOptions}
                onChange={setPriority}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label className="knit-label" style={{ display: 'block', marginBottom: 4, fontSize: 11 }}>
                Assigné :
              </label>
              <KnitSelect
                value={assignee}
                options={assigneeOptions}
                onChange={setAssignee}
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <div>
            <label className="knit-label" style={{ display: 'block', marginBottom: 4, fontSize: 11 }}>
              Note cible d'enregistrement :
            </label>
            <input
              type="text"
              className="knit-input"
              value={targetPath}
              onChange={(e) => setTargetPath(e.target.value)}
              style={{ width: '100%', fontSize: 11, fontFamily: 'var(--knit-font-mono)' }}
              data-tooltip="Fichier où la tâche sera insérée"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <button type="button" className="knit-btn" onClick={onClose}>
              Annuler
            </button>
            <button
              type="submit"
              className="knit-btn knit-btn-primary"
              disabled={isSubmitting || !title.trim()}
              style={{ fontWeight: 600 }}
            >
              {isSubmitting ? 'Ajout en cours…' : 'Ajouter à l\'agenda'}
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
