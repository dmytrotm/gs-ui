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

  setBackendUrl: (url: string) => void;
  setWsStatus: (status: 'connected' | 'connecting' | 'disconnected') => void;
  setActiveRunId: (id: string | null) => void;
  setSelectedSource: (source: SelectedSource | null) => void;
  toggleSettingsPanel: () => void;
  setSettingsPanelOpen: (open: boolean) => void;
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

  setBackendUrl: (url: string) => {
    try { localStorage.setItem('gs_backend_url', url); } catch {}
    set({ backendUrl: url });
  },
  setWsStatus: (status) => set({ wsStatus: status }),
  setActiveRunId: (id) => set({ activeRunId: id }),
  setSelectedSource: (source) => set({ selectedSource: source }),
  toggleSettingsPanel: () => set((s) => ({ settingsPanelOpen: !s.settingsPanelOpen })),
  setSettingsPanelOpen: (open) => set({ settingsPanelOpen: open }),
}));
