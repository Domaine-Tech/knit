/**
 * Contrats TypeScript du moteur de Harnais IA de coffre (`knit-core/src/vault/harness`).
 */

export type HarnessFileStrategy = 'managed_block' | 'managed_file' | 'seed_once';

export type HarnessFileStatusKind =
  | 'up_to_date'
  | 'update_available'
  | 'customized'
  | 'missing'
  | 'seeded';

export type HarnessSyncAction =
  | 'installed'
  | 'updated'
  | 'up_to_date'
  | 'disabled'
  | 'skipped_join_shell';

export type HarnessSyncMode = 'auto' | 'install_or_update' | 'force_reset_all';

export interface HarnessFileStatus {
  rel_path: string;
  label: string;
  description: string;
  strategy: HarnessFileStrategy;
  status: HarnessFileStatusKind;
  exists: boolean;
  editable: boolean;
  resettable: boolean;
}

export interface HarnessStatusReport {
  installed: boolean;
  disabled: boolean;
  auto_update: boolean;
  schema_version: number;
  installed_knit_version: string | null;
  target_knit_version: string;
  update_available: boolean;
  updated_at_ms: number | null;
  files: HarnessFileStatus[];
}

export interface HarnessSyncReport {
  action: HarnessSyncAction;
  knit_version: string;
  created: string[];
  updated: string[];
  preserved_custom: string[];
  skipped_deleted: string[];
  backups: string[];
}
