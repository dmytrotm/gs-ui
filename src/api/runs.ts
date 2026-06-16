import { useQuery, useMutation } from '@tanstack/react-query';
import { apiFetch, apiPost } from './client';

export interface RunParams {
  name?: string;
  source_path: string;
  scene: string;
  optimizer_type: string;
  densification_strategy: string;
  cauchy_activation: boolean;
  cauchy_loss: boolean;
  entropy_reg: boolean;
  iterations: number;
  sh_degree: number;
  white_background: boolean;
}

export interface Run {
  id: string;
  status: string;
  params: Partial<RunParams> & Record<string, unknown>;
  metrics: Record<string, number>;
  created_at?: number;
  viewer_url?: string | null;
  previews?: string[];
  error?: string;
}

export function useRuns() {
  return useQuery<Run[]>({
    queryKey: ['runs'],
    queryFn: () => apiFetch<Run[]>('/api/runs'),
    staleTime: 3000,
    refetchInterval: 5000,
    refetchOnWindowFocus: false,
  });
}

export function useRun(id: string | null, pollMs?: number) {
  return useQuery<Run>({
    queryKey: ['runs', id],
    queryFn: () => apiFetch<Run>(`/api/runs/${id}`),
    enabled: !!id,
    staleTime: 3000,
    refetchInterval: pollMs,
    refetchOnWindowFocus: false,
  });
}

export function useRunRenders(id: string | null) {
  return useQuery<{ renders: string[] }>({
    queryKey: ['runs', id, 'renders'],
    queryFn: () => apiFetch<{ renders: string[] }>(`/api/runs/${id}/renders`),
    enabled: !!id,
    staleTime: 10000,
    refetchOnWindowFocus: false,
  });
}

export function useStartRun() {
  return useMutation({
    mutationFn: (params: RunParams) =>
      apiPost<{ run_id: string; viewer_url: string | null }>('/api/runs', params),
  });
}

export function useStartView() {
  return useMutation({
    mutationFn: (runId: string) =>
      apiPost<{ ok: boolean; viewer_url: string | null }>(`/api/runs/${runId}/view`, {}),
  });
}

export function useStopRun() {
  return useMutation({
    mutationFn: (runId: string) =>
      apiPost<{ ok: boolean }>(`/api/runs/${runId}/stop`, {}),
  });
}
