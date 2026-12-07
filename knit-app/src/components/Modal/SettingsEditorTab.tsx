import React, { useSyncExternalStore } from 'react';
import { editorPrefsStore } from '../../stores/editorPrefsStore';

const cardStyle: React.CSSProperties = {
  padding: '14px 14px 16px',
  borderRadius: 'var(--knit-radius-md)',
  border: '1px solid var(--knit-border)',
  background: 'var(--knit-bg)',
};

export const SettingsEditorTab: React.FC = () => {
  const prefs = useSyncExternalStore(
    editorPrefsStore.subscribe,
    editorPrefsStore.getSnapshot
  );

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <label className="knit-label" htmlFor="knit-pref-fontsize" style={{ padding: 0 }}>
            Taille de police éditeur : {prefs.fontSize} px
          </label>
          <span style={{ fontSize: 11, color: 'var(--knit-text-muted)' }}>11 – 22 px</span>
        </div>
        <input
          id="knit-pref-fontsize"
          type="range"
          min={11}
          max={22}
          step={1}
          value={prefs.fontSize}
          onChange={(e) => editorPrefsStore.update({ fontSize: Number(e.target.value) })}
          style={{ width: '100%' }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', margin: '12px 0 8px' }}>
          <label className="knit-label" htmlFor="knit-pref-lineheight" style={{ padding: 0 }}>
            Interligne : {prefs.lineHeight.toFixed(2)}
          </label>
          <span style={{ fontSize: 11, color: 'var(--knit-text-muted)' }}>1.2 – 2.2</span>
        </div>
        <input
          id="knit-pref-lineheight"
          type="range"
          min={1.2}
          max={2.2}
          step={0.05}
          value={prefs.lineHeight}
          onChange={(e) => editorPrefsStore.update({ lineHeight: Number(e.target.value) })}
          style={{ width: '100%' }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', margin: '12px 0 8px' }}>
          <label className="knit-label" htmlFor="knit-pref-width" style={{ padding: 0 }}>
            Largeur de lecture centrée : {prefs.readingWidth} px
          </label>
          <span style={{ fontSize: 11, color: 'var(--knit-text-muted)' }}>560 – 1200 px</span>
        </div>
        <input
          id="knit-pref-width"
          type="range"
          min={560}
          max={1200}
          step={20}
          value={prefs.readingWidth}
          onChange={(e) => editorPrefsStore.update({ readingWidth: Number(e.target.value) })}
          style={{ width: '100%' }}
        />
      </div>

      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label className="knit-label" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 0, cursor: 'pointer' }}>
          <input
            type="checkbox"
            className="knit-checkbox"
            checked={prefs.showLineNumbers}
            onChange={(e) => editorPrefsStore.update({ showLineNumbers: e.target.checked })}
          />
          <span>Afficher les numéros de ligne dans la marge</span>
        </label>

        <label className="knit-label" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 0, cursor: 'pointer' }}>
          <input
            type="checkbox"
            className="knit-checkbox"
            checked={prefs.spellcheck}
            onChange={(e) => editorPrefsStore.update({ spellcheck: e.target.checked })}
          />
          <span>Activer le correcteur orthographique du navigateur</span>
        </label>

        <div style={{ marginTop: 4 }}>
          <label className="knit-label" htmlFor="knit-pref-daily" style={{ display: 'block', padding: 0, marginBottom: 6 }}>
            Dossier des notes quotidiennes (Ctrl+Shift+J) :
          </label>
          <input
            id="knit-pref-daily"
            type="text"
            className="knit-input"
            value={prefs.dailyNoteFolder}
            onChange={(e) => editorPrefsStore.update({ dailyNoteFolder: e.target.value })}
            style={{ width: '100%', fontFamily: 'var(--knit-font-mono)' }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="knit-btn" onClick={() => editorPrefsStore.reset()}>
          Réinitialiser par défaut
        </button>
      </div>
    </section>
  );
};
