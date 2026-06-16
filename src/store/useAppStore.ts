import { create } from 'zustand';

interface SelectedSource {
  datasetId: string;
  datasetName: string;
  scene: string;
  sourcePath: string;
  type: 'canonical' | 'upload';
  videoUrl?: string;
  thumbnailUrl?: string;
}

interface AppState {
  backendUrl: string;
  wsStatus: 'connected' | 'connecting' | 'disconnected';
  activeRunId: string | null;
  selectedSource: SelectedSource | null;
  settingsPanelOpen: boolean;
  setupParamValues: Record<string, string | number | boolean> | null;
  setupShowUpload: boolean;
  setupUploadedFile: string | null;
  setupUploadId: string | null;
  setupColmapJobId: string | null;

  setBackendUrl: (url: string) => void;
  setWsStatus: (status: 'connected' | 'connecting' | 'disconnected') => void;
  setActiveRunId: (id: string | null) => void;
  setSelectedSource: (source: SelectedSource | null) => void;
  toggleSettingsPanel: () => void;
  setSettingsPanelOpen: (open: boolean) => void;
  setSetupParamValues: (values: Record<string, string | number | boolean>) => void;
  setSetupShowUpload: (show: boolean) => void;
  setSetupUploadedFile: (file: string | null) => void;
  setSetupUploadId: (id: string | null) => void;
  setSetupColmapJobId: (id: string | null) => void;
  
  setupExpandedDatasetId: string | null;
  setupDownloadingJobs: Record<string, string>;
  setSetupExpandedDatasetId: (id: string | null) => void;
  setSetupDownloadingJobs: (jobs: Record<string, string>) => void;
}

const DEFAULT_BACKEND_URL = '';

function getStoredBackendUrl(): string {
  try {
    return localStorage.getItem('gs_backend_url') || DEFAULT_BACKEND_URL;
  } catch {
    return DEFAULT_BACKEND_URL;
  }
}

export const useAppStore = create<AppState>((set) => ({
  backendUrl: getStoredBackendUrl(),
  wsStatus: 'disconnected',
  activeRunId: null,
  selectedSource: null,
  settingsPanelOpen: false,

  setupParamValues: null,
  setupShowUpload: false,
  setupUploadedFile: null,
  setupUploadId: null,
  setupColmapJobId: null,
  setupExpandedDatasetId: null,
  setupDownloadingJobs: {},

  setBackendUrl: (url: string) => {
    try { localStorage.setItem('gs_backend_url', url); } catch {}
    set({ backendUrl: url });
  },
  setWsStatus: (status) => set({ wsStatus: status }),
  setActiveRunId: (id) => set({ activeRunId: id }),
  setSelectedSource: (source) => set({ selectedSource: source }),
  toggleSettingsPanel: () => set((s) => ({ settingsPanelOpen: !s.settingsPanelOpen })),
  setSettingsPanelOpen: (open) => set({ settingsPanelOpen: open }),
  setSetupParamValues: (values) => set({ setupParamValues: values }),
  setSetupShowUpload: (show) => set({ setupShowUpload: show }),
  setSetupUploadedFile: (file) => set({ setupUploadedFile: file }),
  setSetupUploadId: (id) => set({ setupUploadId: id }),
  setSetupColmapJobId: (id) => set({ setupColmapJobId: id }),
  setSetupExpandedDatasetId: (id) => set({ setupExpandedDatasetId: id }),
  setSetupDownloadingJobs: (jobs) => set({ setupDownloadingJobs: jobs }),
}));
