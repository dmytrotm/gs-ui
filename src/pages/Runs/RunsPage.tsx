import { useState, useRef, useCallback, useEffect } from 'react';
import { useRuns, useRunRenders } from '../../api/runs';
import type { Run } from '../../api/runs';
import { useAppStore } from '../../store/useAppStore';
import { useLiveRun } from '../../hooks/useLiveRun';
import './RunsPage.css';

// ─── Metric value ───
function MetricValue({ label, value, unit }: { label: string; value: number | null; unit?: string }) {
  return (
    <div className="metric-item">
      <span className="metric-label">{label}</span>
      <span className="metric-value">
        {value !== null && value !== undefined ? `${value.toFixed(4)}${unit || ''}` : '—'}
      </span>
    </div>
  );
}

// ─── Render gallery ───
function RenderGallery({ runId }: { runId: string }) {
  const { data } = useRunRenders(runId);
  const backendUrl = useAppStore((s) => s.backendUrl);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  if (!data?.renders?.length) {
    return null;
  }

  return (
    <div className="render-gallery">
      <div className="render-gallery-label">Renders</div>
      <div className="render-strip">
        {data.renders.map((path, i) => (
          <img
            key={i}
            src={`${backendUrl}${path}`}
            className="render-thumb"
            alt={`render ${i}`}
            onClick={() => setLightboxSrc(`${backendUrl}${path}`)}
          />
        ))}
      </div>
      {lightboxSrc && (
        <div className="lightbox-overlay" onClick={() => setLightboxSrc(null)}>
          <img src={lightboxSrc} alt="full render" />
        </div>
      )}
    </div>
  );
}

// ─── Viewer iframe with loading/error handling ───
function ViewerFrame({ viewerUrl }: { viewerUrl: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [viewerState, setViewerState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [retryKey, setRetryKey] = useState(0);
  const [backendReady, setBackendReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    const checkBackend = async () => {
      try {
        // Ping the viewer endpoint. If it returns 502, it will be res.ok = false
        const res = await fetch(viewerUrl.split('?')[0]); 
        if (res.ok) {
          if (mounted) setBackendReady(true);
        } else {
          if (mounted) setTimeout(checkBackend, 2000);
        }
      } catch (err) {
        if (mounted) setTimeout(checkBackend, 2000);
      }
    };
    if (!backendReady) {
      checkBackend();
    }
    return () => { mounted = false; };
  }, [viewerUrl, backendReady, retryKey]);

  const handleLoad = useCallback(() => {
    setViewerState('loaded');
  }, []);

  const handleError = useCallback(() => {
    setViewerState('error');
  }, []);

  const handleRetry = useCallback(() => {
    setViewerState('loading');
    setBackendReady(false);
    setRetryKey(k => k + 1);
  }, []);

  return (
    <>
      {viewerState === 'loading' && (
        <div className="viewer-loading">
          <div className="viewer-loading-spinner" />
          <span>Connecting to 3D viewer…</span>
        </div>
      )}
      {viewerState === 'error' && (
        <div className="viewer-error">
          <div className="viewer-error-icon">⚠</div>
          <div className="viewer-error-msg">Viewer not responding</div>
          <button className="viewer-retry-btn" onClick={handleRetry}>Retry</button>
        </div>
      )}
      <iframe
        ref={iframeRef}
        key={retryKey}
        src={backendReady ? viewerUrl : 'about:blank'}
        title="3D Viewer"
        onLoad={handleLoad}
        onError={handleError}
        style={{ opacity: viewerState === 'loaded' && backendReady ? 1 : 0 }}
      />
    </>
  );
}

// ─── Active run section ───
function ActiveRun() {
  const activeRunId = useAppStore((s) => s.activeRunId);
  const liveRun = useLiveRun(activeRunId);
  const { data: runs } = useRuns();
  const historicalRun = runs?.find(r => r.id === activeRunId);
  const backendUrl = useAppStore((s) => s.backendUrl);
  const [showRenders, setShowRenders] = useState(false);
  const [viewerExpanded, setViewerExpanded] = useState(false);
  const [forceView, setForceView] = useState(false);
  const [startingViewer, setStartingViewer] = useState(false);

  const handleStartViewer = async () => {
    try {
      setStartingViewer(true);
      const res = await fetch(`${backendUrl}/api/runs/${activeRunId}/view`, { method: 'POST' });
      if (!res.ok) {
        const d = await res.json();
        alert(d.error || 'Failed to start viewer');
        return;
      }
      // Wait a moment for the server to spin up
      setTimeout(() => setForceView(true), 2000);
    } catch (e) {
      alert('Error connecting to backend: ' + e);
    } finally {
      setStartingViewer(false);
    }
  };

  if (!activeRunId) {
    return (
      <div className="active-run">
        <div className="empty-state">
          <div className="empty-state-icon">◇</div>
          <div className="empty-state-title">No active run</div>
          <div className="empty-state-hint">Start a training run from the Setup page to see live progress and the 3D viewer.</div>
        </div>
      </div>
    );
  }

  const iteration = liveRun?.iteration ?? 0;
  const total = liveRun?.total ?? 1;
  const pct = total > 0 ? (iteration / total) * 100 : 0;
  const status = liveRun?.status ?? historicalRun?.status ?? 'running';

  // Build proxy viewer URL that forces all 3D viewer traffic through port 5173.
  // We use Vite proxy for the HTML payload, and pass `?websocket=` so Viser 
  // routes its internal WebSocket engine securely through the proxy instead of 
  // trying to reach port 8081 directly, resolving firewall connection timeouts.
  const viewerUrl = (() => {
    try {
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsDomain = backendUrl ? new URL(backendUrl).host : window.location.host;
      const wsServerString = `${wsProtocol}//${wsDomain}/viewer_ws`;
      
      // Load the Viser HTML from the proxy, and pass the explicit websocket endpoint
      // Note: viser uses the 'server' query parameter to override the WS url
      return `/viewer/?websocket=${encodeURIComponent(wsServerString)}`;
    } catch {
      return '/viewer/';
    }
  })();

  return (
    <div className="active-run">
      <div className="active-run-header">
        <div className="active-run-header-left">
          <span className="active-run-title">run/{activeRunId}</span>
          <span className={`active-run-status ${status}`}>
            <span className={`status-indicator ${status}`} />
            {status}
          </span>
        </div>
        <div className="active-run-header-right">
          {status === 'running' && (
            <span className="active-run-pct">{Math.round(pct)}%</span>
          )}
        </div>
      </div>

      <div className={`active-run-body ${viewerExpanded ? 'viewer-expanded' : ''}`}>
        {/* Left half */}
        <div className="active-run-left">
          <div className="progress-bar-container">
            <div className="progress-bar-track">
              <div className="progress-bar-fill" style={{ width: `${Math.min(pct, 100)}%` }} />
            </div>
            <div className="progress-bar-label">
              {iteration.toLocaleString()} / {total.toLocaleString()}
            </div>
          </div>

          <div className="live-metrics">
            <MetricValue label="Loss" value={liveRun?.loss ?? null} />
            <MetricValue label="PSNR" value={liveRun?.psnr ?? historicalRun?.metrics?.psnr ?? null} unit=" dB" />
            <MetricValue
              label="VRAM"
              value={(liveRun?.vram_mb ? liveRun.vram_mb / 1024 : undefined) ?? historicalRun?.metrics?.gpu_mem_gb ?? null}
              unit=" GB"
            />
          </div>

          {status === 'complete' && (liveRun?.metrics || historicalRun?.metrics) && (
            <div className="live-metrics final-metrics">
              <MetricValue label="Final PSNR" value={liveRun?.metrics?.psnr ?? historicalRun?.metrics?.psnr ?? null} unit=" dB" />
              <MetricValue label="SSIM" value={liveRun?.metrics?.ssim ?? historicalRun?.metrics?.ssim ?? null} />
              <MetricValue label="LPIPS" value={liveRun?.metrics?.lpips ?? historicalRun?.metrics?.lpips ?? null} />
            </div>
          )}

          {status === 'error' && liveRun?.error && (
            <div className="run-error-banner">
              <span className="run-error-label">Error</span>
              <span className="run-error-text">{liveRun.error}</span>
            </div>
          )}

          {status === 'complete' && (
            <button className="view-renders-btn" onClick={() => setShowRenders(!showRenders)}>
              {showRenders ? 'Hide renders' : 'View renders →'}
            </button>
          )}
        </div>

        {/* Right half */}
        <div className="active-run-right">
          <div className={`viewer-container ${viewerExpanded ? 'expanded' : ''}`}>
            <div className="viewer-toolbar">
              <span className="viewer-toolbar-label">3D Viewer</span>
              <button
                className="viewer-expand-btn"
                onClick={() => setViewerExpanded(!viewerExpanded)}
                title={viewerExpanded ? 'Collapse viewer' : 'Expand viewer'}
              >
                {viewerExpanded ? '⊖' : '⊕'}
              </button>
            </div>
            <div className="viewer-frame-wrap">
              {status === 'complete' && !forceView ? (
                <div className="viewer-placeholder">
                  <p style={{marginBottom: 10}}>Training complete. Interactive viewer is offline.</p>
                  <button onClick={handleStartViewer} disabled={startingViewer} className="run-action-btn primary">
                    {startingViewer ? 'Starting...' : 'Start 3D Viewer'}
                  </button>
                </div>
              ) : status !== 'error' ? (
                <ViewerFrame viewerUrl={viewerUrl} />
              ) : (
                <div className="viewer-placeholder">
                  Viewer unavailable — run ended with error
                </div>
              )}
            </div>
          </div>

          <div className="preview-container">
            {liveRun?.previewUrl ? (
              <>
                <div className="preview-image-wrap">
                  <img src={`${backendUrl}${liveRun.previewUrl}`} alt="preview" />
                </div>
                <div className="preview-caption">
                  Preview at iteration {liveRun.previewIter?.toLocaleString()} / {total.toLocaleString()}
                </div>
              </>
            ) : (
              <div className="preview-placeholder">
                {status === 'running' ? 'Waiting for first preview…' : 'No preview available'}
              </div>
            )}
          </div>
        </div>
      </div>

      {showRenders && <RenderGallery runId={activeRunId} />}
    </div>
  );
}

// ─── Run history ───
function RunHistory() {
  const { data: runs, isLoading } = useRuns();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const activeRunId = useAppStore((s) => s.activeRunId);
  const setActiveRunId = useAppStore((s) => s.setActiveRunId);

  useEffect(() => {
    if (!activeRunId && runs) {
      const running = runs.find((r) => r.status === 'running');
      if (running) {
        setActiveRunId(running.id);
      }
    }
  }, [runs, activeRunId, setActiveRunId]);

  if (isLoading) return <div className="text-muted">Loading runs…</div>;
  if (!runs?.length) return null;

  return (
    <div className="run-history">
      <div className="run-history-header">History</div>
      <table className="run-history-table">
        <thead>
          <tr>
            <th>Run</th>
            <th>Optimizer</th>
            <th>Densification</th>
            <th>PSNR</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <RunHistoryRow
              key={run.id}
              run={run}
              isExpanded={expandedId === run.id}
              onToggle={() => setExpandedId(expandedId === run.id ? null : run.id)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RunHistoryRow({
  run,
  isExpanded,
  onToggle,
}: {
  run: Run;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const psnr = run.metrics?.psnr;
  const optimizer = run.params?.optimizer_type || '—';
  const densification = run.params?.densification_strategy || '—';
  const status = run.status || 'complete';

  return (
    <>
      <tr onClick={() => { onToggle(); useAppStore.getState().setActiveRunId(run.id); }}>
        <td><span className="run-id-cell">{run.id}</span></td>
        <td>{optimizer}</td>
        <td>{densification}</td>
        <td>{psnr ? psnr.toFixed(2) : '—'}</td>
        <td><span className={`status-pill ${status}`}>{status}</span></td>
      </tr>
      {isExpanded && (
        <tr>
          <td colSpan={5} style={{ padding: 0 }}>
            <div className="run-expanded">
              <div className="run-expanded-metrics">
                <MetricValue label="PSNR" value={run.metrics?.psnr ?? null} unit=" dB" />
                <MetricValue label="SSIM" value={run.metrics?.ssim ?? null} />
                <MetricValue label="LPIPS" value={run.metrics?.lpips ?? null} />
              </div>
              {run.error && (
                <div className="run-error-msg" style={{ color: 'var(--red)', padding: '12px 16px', background: 'var(--red-dim)' }}>
                  <strong>Error: </strong> {run.error}
                </div>
              )}
              {run.params && (
                <div className="params-summary">
                  {Object.entries(run.params).filter(([k]) => k !== 'cfg_args').map(([key, val]) => (
                    <div key={key} className="param-summary-item">
                      <span className="param-summary-key">{key}:</span>
                      <span className="param-summary-val">{String(val)}</span>
                    </div>
                  ))}
                </div>
              )}
              <RenderGallery runId={run.id} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ─── Main Runs Page ───
export function RunsPage() {
  return (
    <div className="runs-page">
      <ActiveRun />
      <RunHistory />
    </div>
  );
}
