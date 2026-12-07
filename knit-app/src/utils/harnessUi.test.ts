import {
  formatHarnessSyncToast,
  getHarnessFileStatusLabel,
  getHarnessStrategyLabel,
  summarizeHarnessFiles,
} from './harnessUi';
import type { HarnessFileStatus, HarnessSyncReport } from '../types';

function assert(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const baseReport: HarnessSyncReport = {
  action: 'up_to_date',
  knit_version: '1.2.0',
  created: [],
  updated: [],
  preserved_custom: [],
  skipped_deleted: [],
  backups: [],
};

// 1. Aucun toast sur up_to_date / disabled / skipped_join_shell
assert(formatHarnessSyncToast(baseReport) === null, 'up_to_date ne doit pas notifier');
assert(
  formatHarnessSyncToast({ ...baseReport, action: 'disabled', created: ['AGENTS.md'] }) === null,
  'disabled ne doit pas notifier'
);
assert(
  formatHarnessSyncToast({ ...baseReport, action: 'skipped_join_shell' }) === null,
  'skipped_join_shell ne doit pas notifier'
);

// 2. Toast installation initiale
const installed = formatHarnessSyncToast({
  ...baseReport,
  action: 'installed',
  created: ['AGENTS.md', 'KNIT.md'],
});
assert(installed !== null && installed.kind === 'success', 'installed doit retourner un succès');
assert(installed.detail.includes('2'), 'detail doit mentionner 2 fichier(s)');

// 3. Toast mise à jour avec préservation perso
const updated = formatHarnessSyncToast({
  ...baseReport,
  action: 'updated',
  updated: ['AGENTS.md'],
  preserved_custom: ['KNIT.md'],
});
assert(updated !== null && updated.kind === 'info', 'updated doit retourner info');
assert(updated.detail.includes('1 mis à jour'), 'detail doit mentionner mis à jour');
assert(updated.detail.includes('1 personnalisé'), 'detail doit mentionner personnalisé');

// 4. Labels et résumé
assert(getHarnessFileStatusLabel('customized') === 'Personnalisé', 'label customized FR');
assert(getHarnessStrategyLabel('managed_block').includes('Bloc géré'), 'label strategy FR');

const files: HarnessFileStatus[] = [
  {
    rel_path: 'AGENTS.md',
    label: 'AGENTS.md',
    description: '',
    strategy: 'managed_block',
    status: 'up_to_date',
    exists: true,
    editable: true,
    resettable: false,
  },
  {
    rel_path: 'KNIT.md',
    label: 'KNIT.md',
    description: '',
    strategy: 'managed_block',
    status: 'customized',
    exists: true,
    editable: true,
    resettable: true,
  },
  {
    rel_path: '.agents/rules/user-custom.md',
    label: 'Perso',
    description: '',
    strategy: 'seed_once',
    status: 'seeded',
    exists: true,
    editable: true,
    resettable: false,
  },
];
const sum = summarizeHarnessFiles(files);
assert(sum.total === 3 && sum.upToDate === 1 && sum.customized === 1 && sum.seeded === 1, 'résumé exact');
