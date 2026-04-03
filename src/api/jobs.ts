import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './client';

export interface Job {
  id: string;
  type: string;
  status: string;
  meta: Record<string, unknown>;
  created_at: number;
}

export function useJob(id: string | null) {
  return useQuery<Job>({
    queryKey: ['jobs', id],
    queryFn: () => apiFetch<Job>(`/api/jobs/${id}`),
    enabled: !!id,
    staleTime: 5000,
    refetchOnWindowFocus: false,
  });
}
