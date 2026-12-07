/**
 * Persistance locale de la session Workspace par coffre (onglets, split, épinglés).
 */

export interface WorkspaceSessionSnapshot {
  openPaths: string[];
  group2Paths: string[];
  activePath: string | null;
  activeGroup2Path: string | null;
  pinnedPaths: string[];
  isSplit: boolean;
  splitDirection: 'vertical' | 'horizontal';
  splitRatio: number;
}

const PREFIX = 'knit-workspace:';

function storageKey(vaultPath: string | null): string {
  return `${PREFIX}${vaultPath || 'default'}`;
}

export function loadWorkspaceSession(vaultPath: string | null): WorkspaceSessionSnapshot | null {
  try {
    const raw = localStorage.getItem(storageKey(vaultPath));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceSessionSnapshot>;
    if (!Array.isArray(parsed.openPaths)) return null;
    return {
      openPaths: parsed.openPaths.filter((p): p is string => typeof p === 'string'),
      group2Paths: Array.isArray(parsed.group2Paths)
        ? parsed.group2Paths.filter((p): p is string => typeof p === 'string')
        : [],
      activePath: typeof parsed.activePath === 'string' ? parsed.activePath : null,
      activeGroup2Path: typeof parsed.activeGroup2Path === 'string' ? parsed.activeGroup2Path : null,
      pinnedPaths: Array.isArray(parsed.pinnedPaths)
        ? parsed.pinnedPaths.filter((p): p is string => typeof p === 'string')
        : [],
      isSplit: Boolean(parsed.isSplit),
      splitDirection: parsed.splitDirection === 'horizontal' ? 'horizontal' : 'vertical',
      splitRatio:
        typeof parsed.splitRatio === 'number' && parsed.splitRatio >= 0.18 && parsed.splitRatio <= 0.82
          ? parsed.splitRatio
          : 0.5,
    };
  } catch {
    return null;
  }
}

export function saveWorkspaceSession(vaultPath: string | null, snap: WorkspaceSessionSnapshot): void {
  if (!vaultPath) return;
  try {
    localStorage.setItem(storageKey(vaultPath), JSON.stringify(snap));
  } catch {
    // Quota localStorage ignoré
  }
}
