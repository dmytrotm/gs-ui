import { useQuery, useMutation } from '@tanstack/react-query';
import { apiFetch, apiPost } from './client';

export interface Dataset {
  id: string;
  name: string;
  type: 'canonical' | 'upload';
  available: boolean;
  scenes: string[];
  video_url?: string;
  thumbnails?: Record<string, string>;
}

export function useDatasets() {
  return useQuery<Dataset[]>({
    queryKey: ['datasets'],
    queryFn: () => apiFetch<Dataset[]>('/api/datasets'),
    staleTime: 10000,
    refetchOnWindowFocus: false,
  });
}

export function useDownloadDataset() {
  return useMutation({
    mutationFn: (id: string) => apiPost<{ job_id: string }>('/api/datasets/download', { id }),
  });
}
