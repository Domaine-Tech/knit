import { useSyncExternalStore, useCallback } from 'react';
import { debugStore } from '../stores/debugStore';
import type { AppViewMode, VaultProfilingReport } from '../types';

const subscribeDebug = (callback: () => void) => debugStore.subscribe(callback);
const getIsDebugActive = () => debugStore.isActive;
const getActiveViewIfDebug = (): AppViewMode =>
  debugStore.isActive ? debugStore.activeView : 'editor';
const getIsBenchmarkingIfDebug = (): boolean =>
  debugStore.isActive ? debugStore.isBenchmarking : false;
const getLatestProfilingReportIfDebug = (): VaultProfilingReport | null =>
  debugStore.isActive ? debugStore.latestProfilingReport : null;

/**
 * Hook React pour écouter l'état du mode debug global dans les composants.
 * Utilise useSyncExternalStore avec des abonnements stables et évite les re-renders
 * sur les changements de vue lorsque le mode debug est inactif.
 */
export function useDebugMode(): {
  isDebugActive: boolean;
  activeView: AppViewMode;
  toggleDebug: () => void;
  isBenchmarking: boolean;
  profilingReport: VaultProfilingReport | null;
  runBenchmark: () => Promise<VaultProfilingReport>;
} {
  const isDebugActive = useSyncExternalStore(subscribeDebug, getIsDebugActive);
  const activeView = useSyncExternalStore(subscribeDebug, getActiveViewIfDebug);
  const isBenchmarking = useSyncExternalStore(subscribeDebug, getIsBenchmarkingIfDebug);
  const profilingReport = useSyncExternalStore(subscribeDebug, getLatestProfilingReportIfDebug);

  const toggleDebug = useCallback(() => {
    debugStore.toggle();
  }, []);

  const runBenchmark = useCallback(() => {
    return debugStore.runVaultBenchmark();
  }, []);

  return {
    isDebugActive,
    activeView,
    toggleDebug,
    isBenchmarking,
    profilingReport,
    runBenchmark,
  };
}
