import { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { StatusDot } from './TopBar';
import { apiFetch } from '../api/client';
import './SettingsPanel.css';

interface HealthInfo {
  ok: boolean;
  gpu: boolean;
  gpu_name: string | null;
}

export function SettingsPanel() {
  const isOpen = useAppStore((s) => s.settingsPanelOpen);
  const setOpen = useAppStore((s) => s.setSettingsPanelOpen);
  const backendUrl = useAppStore((s) => s.backendUrl);
  const setBackendUrl = useAppStore((s) => s.setBackendUrl);
  const wsStatus = useAppStore((s) => s.wsStatus);

  const [urlInput, setUrlInput] = useState(backendUrl);
  const [health, setHealth] = useState<HealthInfo | null>(null);

  useEffect(() => {
    setUrlInput(backendUrl);
  }, [backendUrl]);

  useEffect(() => {
    if (!isOpen) return;
    apiFetch<HealthInfo>('/api/health')
      .then(setHealth)
      .catch(() => setHealth(null));
  }, [isOpen, backendUrl]);

  if (!isOpen) return null;

  const handleSave = () => {
    const trimmed = urlInput.trim().replace(/\/+$/, '');
    if (trimmed) setBackendUrl(trimmed);
  };

  const statusLabel = wsStatus === 'connected' ? 'Connected'
    : wsStatus === 'connecting' ? 'Connecting…'
    : 'Disconnected';

  return (
    <>
      <div className="settings-overlay" onClick={() => setOpen(false)} />
      <div className="settings-panel">
        <div className="settings-header">
          <h3>Settings</h3>
          <button className="settings-close" onClick={() => setOpen(false)}>×</button>
        </div>
        <div className="settings-body">
          <div className="settings-section">
            <label>Backend URL</label>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onBlur={handleSave}
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              placeholder="http://localhost:8765"
            />
          </div>

          <div className="settings-section">
            <label>WebSocket</label>
            <div className="settings-ws-status">
              <StatusDot status={wsStatus} />
              <span>{statusLabel}</span>
            </div>
          </div>

          <div className="settings-section">
            <label>GPU</label>
            <div className="settings-gpu-info">
              {health === null
                ? '—'
                : health.gpu
                  ? `GPU: ${health.gpu_name || 'Detected'}`
                  : 'No GPU detected'}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
