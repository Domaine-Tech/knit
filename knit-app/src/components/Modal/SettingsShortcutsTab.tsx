import React, { useMemo, useState } from 'react';

interface ShortcutEntry {
  shortcut: string;
  label: string;
  category: string;
}

const SHORTCUTS: ShortcutEntry[] = [
  { category: 'Navigation', shortcut: 'Ctrl+O', label: 'Quick Switcher (sauter à une note)' },
  { category: 'Navigation', shortcut: 'Ctrl+P', label: 'Palette de commandes' },
  { category: 'Navigation', shortcut: 'Ctrl+Shift+F', label: 'Recherche globale dans le coffre' },
  { category: 'Navigation', shortcut: 'Ctrl+Shift+O', label: 'Sélecteur de coffres-forts' },
  { category: 'Navigation', shortcut: 'Ctrl+Shift+A', label: 'Ouvrir l’Agenda Global' },
  { category: 'Navigation', shortcut: 'Ctrl+Shift+J', label: 'Ouvrir la note quotidienne' },
  { category: 'Édition & Vues', shortcut: 'Ctrl+N / Ctrl+T', label: 'Nouvelle note' },
  { category: 'Édition & Vues', shortcut: 'Ctrl+S', label: 'Enregistrer le document actif' },
  { category: 'Édition & Vues', shortcut: 'Ctrl+E', label: 'Basculer Source </> ↔ Rendu visuel' },
  { category: 'Édition & Vues', shortcut: 'Ctrl+Shift+L', label: 'Mode Lecture / Zen' },
  { category: 'Édition & Vues', shortcut: 'Ctrl+Shift+K', label: 'Convertir Note ↔ Kanban' },
  { category: 'Édition & Vues', shortcut: 'Ctrl+Shift+C', label: 'Packager le contexte IA' },
  { category: 'Édition & Vues', shortcut: 'Ctrl+F / Ctrl+H', label: 'Rechercher / Remplacer local' },
  { category: 'Onglets & Split', shortcut: 'Ctrl+\\', label: 'Scinder / fermer la vue partagée' },
  { category: 'Onglets & Split', shortcut: 'Ctrl+W', label: 'Fermer l’onglet actif' },
  { category: 'Onglets & Split', shortcut: 'Ctrl+Shift+T', label: 'Rouvrir le dernier onglet fermé' },
  { category: 'Onglets & Split', shortcut: 'Ctrl+Tab / Shift+Tab', label: 'Onglet suivant / précédent' },
  { category: 'Onglets & Split', shortcut: 'Ctrl+1 … Ctrl+9', label: 'Aller directement à l’onglet' },
  { category: 'Développement', shortcut: 'Ctrl+Alt+D', label: 'Mode Debug Global (Inspecteur)' },
];

export const SettingsShortcutsTab: React.FC = () => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SHORTCUTS;
    return SHORTCUTS.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.shortcut.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input
        type="search"
        className="knit-input"
        placeholder="Filtrer les raccourcis…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ width: '100%' }}
      />
      <div
        style={{
          border: '1px solid var(--knit-border)',
          borderRadius: 'var(--knit-radius-md)',
          background: 'var(--knit-bg)',
          maxHeight: 280,
          overflowY: 'auto',
        }}
      >
        {filtered.map((item) => (
          <div
            key={item.shortcut}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              padding: '7px 12px',
              borderBottom: '1px solid var(--knit-border-subtle)',
              fontSize: 12,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ color: 'var(--knit-text)', fontWeight: 500 }}>{item.label}</div>
              <div style={{ fontSize: 10, color: 'var(--knit-text-muted)' }}>{item.category}</div>
            </div>
            <kbd className="knit-kbd" style={{ flexShrink: 0 }}>
              {item.shortcut}
            </kbd>
          </div>
        ))}
      </div>
    </section>
  );
};
