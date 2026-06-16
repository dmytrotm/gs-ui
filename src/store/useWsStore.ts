import { create } from 'zustand';

export interface JobProgress {
  job_id: string;
  jobType: string;
  step: string;
  message: string;
  percent?: number;
  status: 'running' | 'complete' | 'error';
  error?: string;
}

export interface RunProgress {
  run_id: string;
  iteration: number;
  total: number;
  loss: number | null;
  psnr: number | null;
  vram_mb: number | null;
  status: 'running' | 'complete' | 'error';
  previewUrl: string | null;
  previewIter: number | null;
  metrics: Record<string, number>;
  error?: string;
  error_message?: string;
}

interface WsState {
  jobs: Record<string, JobProgress>;
  runs: Record<string, RunProgress>;

  dispatchMessage: (msg: Record<string, unknown>) => void;
  clearJob: (jobId: string) => void;
  clearRun: (runId: string) => void;
}

export const useWsStore = create<WsState>((set) => ({
  jobs: {},
  runs: {},

  dispatchMessage: (msg) => {
    const type = msg.type as string;

    switch (type) {
      case 'job_progress':
        set((s) => ({
          jobs: {
            ...s.jobs,
            [msg.job_id as string]: {
              ...(s.jobs[msg.job_id as string] || {}),
              job_id: msg.job_id as string,
              jobType: msg.jobType as string,
              step: msg.step as string,
              message: msg.message as string,
              percent: msg.percent as number | undefined,
              status: 'running',
            },
          },
        }));
        break;

      case 'job_complete':
        set((s) => ({
          jobs: {
            ...s.jobs,
            [msg.job_id as string]: {
              ...(s.jobs[msg.job_id as string] || { job_id: msg.job_id, jobType: msg.jobType, step: '', message: '' }),
              status: 'complete',
              percent: 100,
            },
          },
        }));
        break;

      case 'job_error':
        set((s) => ({
          jobs: {
            ...s.jobs,
            [msg.job_id as string]: {
              ...(s.jobs[msg.job_id as string] || { job_id: msg.job_id, jobType: msg.jobType, step: '', message: '' }),
              status: 'error',
              error: msg.error as string,
            },
          },
        }));
        break;

      case 'run_progress':
        set((s) => {
          const existing = s.runs[msg.run_id as string];
          return {
            runs: {
              ...s.runs,
              [msg.run_id as string]: {
                ...(existing || { previewUrl: null, previewIter: null, metrics: {} }),
                run_id: msg.run_id as string,
                iteration: msg.iteration as number,
                total: msg.total as number,
                loss: (msg.loss as number) ?? existing?.loss ?? null,
                psnr: (msg.psnr as number) ?? existing?.psnr ?? null,
                vram_mb: (msg.vram_mb as number) ?? existing?.vram_mb ?? null,
                status: 'running',
              },
            },
          };
        });
        break;

      case 'run_preview':
        set((s) => ({
          runs: {
            ...s.runs,
            [msg.run_id as string]: {
              ...(s.runs[msg.run_id as string] || {
                run_id: msg.run_id, iteration: 0, total: 0,
                loss: null, psnr: null, vram_mb: null, status: 'running', metrics: {},
              }),
              previewUrl: msg.image_url as string,
              previewIter: msg.iter as number,
            },
          },
        }));
        break;

      case 'run_complete':
        set((s) => ({
          runs: {
            ...s.runs,
            [msg.run_id as string]: {
              ...(s.runs[msg.run_id as string] || {
                run_id: msg.run_id, iteration: 0, total: 0,
                loss: null, psnr: null, vram_mb: null, previewUrl: null, previewIter: null,
              }),
              status: 'complete',
              metrics: (msg.metrics as Record<string, number>) || {},
            },
          },
        }));
        break;

      case 'run_error':
        set((s) => ({
          runs: {
            ...s.runs,
            [msg.run_id as string]: {
              ...(s.runs[msg.run_id as string] || {
                run_id: msg.run_id, iteration: 0, total: 0,
                loss: null, psnr: null, vram_mb: null, previewUrl: null, previewIter: null, metrics: {},
              }),
              status: 'error',
              error: msg.error as string,
            },
          },
        }));
        break;
    }
  },

  clearJob: (jobId) =>
    set((s) => {
      const { [jobId]: _, ...rest } = s.jobs;
      return { jobs: rest };
    }),

  clearRun: (runId) =>
    set((s) => {
      const { [runId]: _, ...rest } = s.runs;
      return { runs: rest };
    }),
}));
