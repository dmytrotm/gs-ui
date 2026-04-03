import { useWsStore } from '../store/useWsStore';
import type { RunProgress } from '../store/useWsStore';

export function useLiveRun(runId: string | null): RunProgress | null {
  return useWsStore((s) => (runId ? s.runs[runId] ?? null : null));
}
