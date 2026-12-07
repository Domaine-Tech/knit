import React, { useCallback, useEffect, useState } from 'react';
import { DuotoneIcon } from '../Icons/DuotoneIcon';
import { vaultStore } from '../../stores/vaultStore';
import { tabStore } from '../../stores/tabStore';
import { toast } from '../../stores/toastStore';
import { dialog } from '../../stores/dialogStore';
import {
  inspectVaultHarness,
  isDemoVaultPath,
  resetVaultHarnessFile,
  setVaultHarnessAutoUpdate,
  syncVaultHarness,
} from '../../stores/vaultIo';
import { isTauriEnvironment } from '../../utils/env';
import {
  formatHarnessSyncToast,
  getHarnessFileStatusLabel,
  getHarnessStrategyLabel,
  summarizeHarnessFiles,
} from '../../utils/harnessUi';
import type { HarnessFileStatusKind, HarnessStatusReport } from '../../types';

export interface SettingsHarnessTabProps {
  onCloseModal: () => void;
}

const cardStyle: React.CSSProperties = {
  padding: '12px 14px',
  borderRadius: 'var(--knit-radius-md)',
  border: '1px solid var(--knit-border)',
  background: 'var(--knit-bg)',
};

function statusBadgeStyle(status: HarnessFileStatusKind): React.CSSProperties {
  const colorMap: Record<HarnessFileStatusKind, string> = {
    up_to_date: 'var(--knit-success, #22a06b)',
    seeded: 'var(--knit-primary)',
    customized: 'var(--knit-warning, #d97706)',
    update_available: 'var(--knit-primary)',
    missing: 'var(--knit-text-muted)',
  };
  const c = colorMap[status];
  return {
    fontSize: 10,
    fontWeight: 600,
    padding: '2px 7px',
    borderRadius: 999,
    border: `1px solid color-mix(in srgb, ${c} 40%, var(--knit-border))`,
    background: `color-mix(in srgb, ${c} 12%, transparent)`,
    color: c,
    whiteSpace: 'nowrap',
  };
}

export const SettingsHarnessTab: React.FC<SettingsHarnessTabProps> = ({ onCloseModal }) => {
  const vaultPath = vaultStore.vaultPath;
  const isDesktopRealVault = isTauriEnvironment() && !!vaultPath && !isDemoVaultPath(vaultPath);

  const [report, setReport] = useState<HarnessStatusReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!isDesktopRealVault || !vaultPath) return;
    setLoading(true);
    try {
      const next = await inspectVaultHarness(vaultPath);
      setReport(next);
    } catch (err) {
      toast.error('Inspection harnais impossible', String(err));
    } finally {
      setLoading(false);
    }
  }, [isDesktopRealVault, vaultPath]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!isDesktopRealVault || !vaultPath) {
    return (
      <section style={cardStyle}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Harnais IA du coffre</div>
        <p style={{ margin: 0, fontSize: 12, color: 'var(--knit-text-muted)', lineHeight: 1.5 }}>
          La gestion et la mise à jour sur disque du harnais IA (<code>AGENTS.md</code>,{' '}
          <code>.agents/</code>, shims IDE) sont disponibles dans l’application desktop sur un coffre local.
        </p>
      </section>
    );
  }

  const openVaultFile = async (relPath: string) => {
    try {
      const content = await vaultStore.readFile(relPath);
      tabStore.openTab(relPath, false, content);
      onCloseModal();
    } catch (err) {
      toast.error('Ouverture impossible', String(err));
    }
  };

  const handleSync = async (mode: 'install_or_update' | 'force_reset_all') => {
    if (mode === 'force_reset_all') {
      const ok = await dialog.confirm({
        title: 'Réinitialiser les bases du harnais',
        message:
          'Les fichiers gérés modifiés seront sauvegardés dans .knit/harness-backups/ avant réinitialisation. Vos fichiers personnels (.agents/rules/user-custom.md et .knit/AI_MEMORY.md) ne seront jamais écrasés.',
        confirmLabel: 'Réinitialiser',
        cancelLabel: 'Annuler',
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const res = await syncVaultHarness(vaultPath, mode);
      await vaultStore.reloadTree();
      await refresh();
      const summary = formatHarnessSyncToast(res);
      if (summary) {
        if (summary.kind === 'success') toast.success(summary.title, summary.detail);
        else toast.info(summary.title, summary.detail);
      } else {
        toast.info('Harnais IA à jour', `Version Knit ${res.knit_version}`);
      }
    } catch (err) {
      toast.error('Synchronisation échouée', String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAutoUpdate = async (enabled: boolean) => {
    setBusy(true);
    try {
      const next = await setVaultHarnessAutoUpdate(vaultPath, enabled);
      setReport(next);
      toast.info(
        enabled ? 'Mise à jour auto activée' : 'Mise à jour auto désactivée',
        enabled
          ? 'Le harnais sera mis à jour avec les nouvelles versions de Knit.'
          : 'Vos fichiers resteront figés jusqu’à une action manuelle.'
      );
    } catch (err) {
      toast.error('Modification impossible', String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResetOne = async (relPath: string) => {
    const ok = await dialog.confirm({
      title: `Réinitialiser ${relPath}`,
      message:
        'Une copie de sauvegarde sera créée dans .knit/harness-backups/ et la section gérée par Knit sera restaurée (vos sections hors marqueurs sont préservées).',
      confirmLabel: 'Restaurer',
      cancelLabel: 'Annuler',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await resetVaultHarnessFile(vaultPath, relPath);
      await vaultStore.reloadTree();
      await refresh();
      toast.success('Fichier restauré', res.backups[0] ? `Sauvegarde : ${res.backups[0]}` : relPath);
    } catch (err) {
      toast.error('Réinitialisation impossible', String(err));
    } finally {
      setBusy(false);
    }
  };

  const summary = report ? summarizeHarnessFiles(report.files) : null;
  const customRuleExists = report?.files.some(
    (f) => f.rel_path === '.agents/rules/user-custom.md' && f.exists
  );

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            {report?.installed ? 'Harnais IA actif' : report?.disabled ? 'Harnais désactivé' : 'Harnais absent'}
          </div>
          {report && (
            <span style={{ fontSize: 11, color: 'var(--knit-text-muted)', fontFamily: 'var(--knit-font-mono)' }}>
              {report.installed_knit_version ? `v${report.installed_knit_version}` : '—'} → v{report.target_knit_version}
            </span>
          )}
        </div>
        {summary && (
          <div style={{ marginTop: 6, fontSize: 11, color: 'var(--knit-text-muted)' }}>
            {summary.upToDate} à jour · {summary.customized} personnalisé(s) · {summary.updateAvailable} maj dispo · {summary.missing} absent(s)
          </div>
        )}
        <label
          className="knit-label"
          style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, padding: 0, cursor: 'pointer' }}
        >
          <input
            type="checkbox"
            className="knit-checkbox"
            disabled={busy || !report}
            checked={report?.auto_update ?? true}
            onChange={(e) => void handleToggleAutoUpdate(e.target.checked)}
          />
          <span>Mettre à jour automatiquement à l’ouverture du coffre</span>
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <button
            type="button"
            className="knit-btn knit-btn-primary"
            disabled={busy || loading}
            onClick={() => void handleSync('install_or_update')}
          >
            <DuotoneIcon name="sync" size={13} />
            <span>{report?.installed ? 'Mettre à jour / Compléter' : 'Installer le harnais'}</span>
          </button>
          {customRuleExists && (
            <button
              type="button"
              className="knit-btn"
              disabled={busy}
              onClick={() => void openVaultFile('.agents/rules/user-custom.md')}
            >
              <DuotoneIcon name="edit" size={13} />
              <span>Éditer mes règles perso</span>
            </button>
          )}
          <button
            type="button"
            className="knit-btn"
            disabled={busy || !report?.installed}
            onClick={() => void handleSync('force_reset_all')}
          >
            <span>Réinitialiser les bases</span>
          </button>
        </div>
      </div>

      <div
        style={{
          ...cardStyle,
          padding: 0,
          maxHeight: 240,
          overflowY: 'auto',
        }}
      >
        {loading && !report ? (
          <div style={{ padding: 14, fontSize: 12, color: 'var(--knit-text-muted)' }}>Inspection…</div>
        ) : (
          report?.files.map((f, idx) => (
            <div
              key={f.rel_path}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '8px 12px',
                borderTop: idx === 0 ? 'none' : '1px solid var(--knit-border)',
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <code style={{ fontSize: 11.5, fontFamily: 'var(--knit-font-mono)' }}>{f.rel_path}</code>
                  <span style={statusBadgeStyle(f.status)}>{getHarnessFileStatusLabel(f.status)}</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--knit-text-muted)', marginTop: 2 }}>
                  {getHarnessStrategyLabel(f.strategy)} · {f.description}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                {f.editable && (
                  <button
                    type="button"
                    className="knit-btn"
                    style={{ padding: '4px 7px', fontSize: 11 }}
                    data-tooltip="Ouvrir dans Knit"
                    onClick={() => void openVaultFile(f.rel_path)}
                  >
                    <DuotoneIcon name="edit" size={12} />
                  </button>
                )}
                {f.resettable && (
                  <button
                    type="button"
                    className="knit-btn"
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    disabled={busy}
                    data-tooltip="Sauvegarder et restaurer la version Knit"
                    onClick={() => void handleResetOne(f.rel_path)}
                  >
                    Réinitialiser
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
