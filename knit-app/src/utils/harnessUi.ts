import type {
  HarnessFileStatus,
  HarnessFileStatusKind,
  HarnessFileStrategy,
  HarnessSyncReport,
} from '../types';

export interface HarnessToastSummary {
  kind: 'success' | 'info';
  title: string;
  detail: string;
}

export interface HarnessFilesSummary {
  total: number;
  upToDate: number;
  customized: number;
  updateAvailable: number;
  missing: number;
  seeded: number;
}

/** Formate un toast discret après installation ou mise à jour du harnais IA. */
export function formatHarnessSyncToast(report: HarnessSyncReport): HarnessToastSummary | null {
  if (
    report.action === 'up_to_date' ||
    report.action === 'disabled' ||
    report.action === 'skipped_join_shell'
  ) {
    return null;
  }

  const changedCount = report.created.length + report.updated.length;
  if (changedCount === 0) return null;

  if (report.action === 'installed') {
    return {
      kind: 'success',
      title: `Harnais IA installé (v${report.knit_version})`,
      detail: `${changedCount} fichier(s) préparés pour vos agents IA.`,
    };
  }

  const parts: string[] = [];
  if (report.created.length > 0) parts.push(`${report.created.length} ajouté(s)`);
  if (report.updated.length > 0) parts.push(`${report.updated.length} mis à jour`);
  if (report.preserved_custom.length > 0) {
    parts.push(`${report.preserved_custom.length} personnalisé(s) préservé(s)`);
  }

  return {
    kind: 'info',
    title: `Harnais IA mis à jour (v${report.knit_version})`,
    detail: parts.join(' · '),
  };
}

export function getHarnessFileStatusLabel(status: HarnessFileStatusKind): string {
  switch (status) {
    case 'up_to_date':
      return 'À jour';
    case 'update_available':
      return 'Mise à jour dispo';
    case 'customized':
      return 'Personnalisé';
    case 'missing':
      return 'Absent';
    case 'seeded':
      return 'Personnel';
  }
}

export function getHarnessStrategyLabel(strategy: HarnessFileStrategy): string {
  switch (strategy) {
    case 'managed_block':
      return 'Bloc géré + notes libres';
    case 'managed_file':
      return 'Géré par Knit';
    case 'seed_once':
      return 'Initialisé une fois';
  }
}

export function summarizeHarnessFiles(files: HarnessFileStatus[]): HarnessFilesSummary {
  const summary: HarnessFilesSummary = {
    total: files.length,
    upToDate: 0,
    customized: 0,
    updateAvailable: 0,
    missing: 0,
    seeded: 0,
  };
  for (const f of files) {
    if (f.status === 'up_to_date') summary.upToDate++;
    else if (f.status === 'customized') summary.customized++;
    else if (f.status === 'update_available') summary.updateAvailable++;
    else if (f.status === 'missing') summary.missing++;
    else if (f.status === 'seeded') summary.seeded++;
  }
  return summary;
}
