import { useState, useEffect } from 'react';
import { useRuns, useRun, useStartView, useStopRun } from '../../api/runs';
import type { Run } from '../../api/runs';
import { useAppStore } from '../../store/useAppStore';
import { useLiveRun } from '../../hooks/useLiveRun';
import './RunsPage.css';

// ─── 3D Viewer iframe ───
const VIEWER_TIMEOUT_MS = 300_000; // 5 min — give up if viser never starts

function ViewerFrame({ src }: { src: string }) {
  const [frameReady, setFrameReady] = useState(false);
  const [viserUp, setViserUp] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    let mounted = true;
    const deadline = Date.now() + VIEWER_TIMEOUT_MS;

    const poll = async () => {
      if (!mounted) return;
      if (Date.now() >= deadline) { setTimedOut(true); return; }
      try {
        const r = await fetch('/viewer/');
        if (r.ok && mounted) { setViserUp(true); return; }
      } catch {}
      if (mounted) setTimeout(poll, 3000);
    };
    poll();
    return () => { mounted = false; };
  }, [src]);

  return (
    <div className="viewer-iframe-wrap">
      {!viserUp && !timedOut && (
        <div className="viewer-placeholder-half">
          <span className="viewer-half-icon" style={{ opacity: 0.15 }}>◌</span>
          <span className="viewer-half-text">3D viewer starting…</span>
        </div>
      )}
      {!viserUp && timedOut && (
        <div className="viewer-placeholder-half">
          <span className="viewer-half-icon" style={{ opacity: 0.2 }}>○</span>
          <span className="viewer-half-text">3D viewer unavailable{'\n'}for this run</span>
        </div>
      )}
      {viserUp && !frameReady && (
        <div className="viewer-placeholder-half">
          <span className="viewer-half-icon" style={{ opacity: 0.15 }}>◌</span>
          <span className="viewer-half-text">Loading viewer…</span>
        </div>
      )}
      {viserUp && (
        <iframe
          key={src}
          src={src}
          title="3D Viewer"
          className="viewer-iframe"
          style={{ opacity: frameReady ? 1 : 0 }}
          onLoad={() => setFrameReady(true)}
        />
      )}
    </div>
  );
}

// ─── Metric cell ───
function MetricCell({ label, value }: { label: string; value: number | number[] | string | null }) {
  const scalar = Array.isArray(value) ? (value.length > 0 ? value[value.length - 1] : null) : value;
  const display =
    scalar !== null && scalar !== undefined
      ? typeof scalar === 'number' ? scalar.toFixed(4) : scalar
      : '—';
  return (
    <div className="metric-cell">
      <span className="metric-cell-label">{label}</span>
      <span className={`metric-cell-value${display === '—' ? ' empty' : ''}`}>{display}</span>
    </div>
  );
}

// ─── Active run card ───
function ActiveRun({ run }: { run: Run | undefined }) {
  const liveRun = useLiveRun(run?.id || null);
  const { mutate: stopRun, isPending: stopping } = useStopRun();
  const [stopConfirm, setStopConfirm] = useState(false);

  if (!run) return null;

  const runName = (run as any).name || run.id;
  const total = liveRun?.total ?? (run.params?.iterations as number) ?? 30000;
  const status = liveRun?.status ?? run?.status ?? 'running';
  const isComplete = status === 'complete';
  const isRunning = status === 'running';
  const iteration = isComplete
    ? total
    : (liveRun?.iteration ?? run?.metrics?.iterations_completed ?? 0);
  const pct = total > 0 ? (iteration / total) * 100 : 0;
  const isError = status === 'error';
  const errorMsg = liveRun?.error ?? (run as any).error ?? '';

  const handleStop = () => {
    if (!stopConfirm) { setStopConfirm(true); return; }
    stopRun(run.id, { onSettled: () => setStopConfirm(false) });
  };

  return (
    <div className="run-card-wrap">
      <div className="run-header">
        <span className="run-name">
          <span className="run-name-prefix">run/</span>
          {runName}
        </span>
        <span className={`run-badge ${status}`}>
          <span className={`run-badge-dot ${status}`} />
          {status.toUpperCase()}
        </span>
        {isRunning && (
          <button
            className={`stop-run-btn${stopConfirm ? ' confirm' : ''}`}
            onClick={handleStop}
            disabled={stopping}
            onBlur={() => setStopConfirm(false)}
          >
            {stopping ? 'Stopping…' : stopConfirm ? 'Confirm stop?' : '■ Stop'}
          </button>
        )}
      </div>

      <div className="progress-wrap">
        <div className="progress-bar">
          <div
            className={`progress-fill${isError ? ' error' : ''}`}
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
        </div>
        <div className="progress-label">
          {iteration.toLocaleString()} / {total.toLocaleString()} iterations
        </div>
      </div>

      <div className="metrics-row">
        <MetricCell label="LOSS" value={liveRun?.loss ?? run?.metrics?.loss ?? null} />
        <MetricCell label="PSNR" value={liveRun?.psnr ?? run?.metrics?.psnr ?? null} />
        <MetricCell
          label="VRAM"
          value={
            liveRun?.vram_mb != null
              ? `${(liveRun.vram_mb / 1024).toFixed(1)} GB`
              : run?.metrics?.vram ?? null
          }
        />
      </div>

      {isError && errorMsg && (
        <div className="error-block">
          <div className="error-block-title">RUNTIME ERROR</div>
          <pre className="error-block-trace">{errorMsg}</pre>
        </div>
      )}
    </div>
  );
}

// ─── Viewer panel ───
function ViewerPanel({
  run,
  expanded,
  onToggleExpand,
  viewingRunId,
  onStartView,
  hasActiveTraining,
}: {
  run: Run | undefined;
  expanded: boolean;
  onToggleExpand: () => void;
  viewingRunId: string | null;
  onStartView: (id: string) => void;
  hasActiveTraining: boolean;
}) {
  const liveRun = useLiveRun(run?.id || null);
  const backendUrl = useAppStore((s) => s.backendUrl);
  const { mutate: startView, isPending: viewLoading } = useStartView();

  const status = liveRun?.status ?? run?.status;
  const isRunning = status === 'running';
  const isError = status === 'error';
  const isComplete = status === 'complete';
  const isViewingThis = viewingRunId === run?.id;
  const showViewer = isRunning || isViewingThis;

  // Poll the run detail for previews every 5s while running
  const { data: runDetail } = useRun(run?.id ?? null, isRunning ? 5000 : undefined);

  // Latest preview: prefer WebSocket realtime, then REST
  const wsPreview = liveRun?.previewUrl ?? null;
  const apiPreviews = runDetail?.previews ?? run?.previews ?? [];
  const latestPreview = wsPreview ?? (apiPreviews.length > 0 ? apiPreviews[apiPreviews.length - 1] : null);

  const viewerSrc = (() => {
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = backendUrl ? new URL(backendUrl).host : window.location.host;
      return `/viewer/?websocket=${encodeURIComponent(`${proto}//${host}/viewer_ws`)}`;
    } catch {
      return '/viewer/';
    }
  })();

  const handleView = () => {
    if (!run) return;
    startView(run.id, {
      onSuccess: () => onStartView(run.id),
    });
  };

  return (
    <div className={`runs-viewer-col${expanded ? ' expanded' : ''}`}>
      <div className="viewer-header">
        <span className="viewer-header-label">3D VIEWER</span>
        <button
          className="viewer-add-btn"
          onClick={onToggleExpand}
          title={expanded ? 'Collapse' : 'Expand'}
        >
          {expanded ? '×' : '+'}
        </button>
      </div>
      <div className="viewer-body">
        {/* Top half: viser iframe or status/action */}
        <div className="viewer-half top">
          {showViewer ? (
            <ViewerFrame src={viewerSrc} key={viewingRunId ?? run?.id ?? 'training'} />
          ) : isComplete && run ? (
            <div className="viewer-placeholder-half">
              <span className="viewer-half-icon" style={{ opacity: 0.25 }}>◈</span>
              <button
                className="viewer-view-btn"
                onClick={handleView}
                disabled={viewLoading || hasActiveTraining}
                title={hasActiveTraining ? 'Stop current training to view archived results' : undefined}
              >
                {viewLoading ? 'Starting…' : 'View in 3D'}
              </button>
              {hasActiveTraining && (
                <span className="viewer-half-text" style={{ marginTop: 6 }}>
                  Training in progress
                </span>
              )}
            </div>
          ) : (
            <div className="viewer-placeholder-half">
              <span className="viewer-half-icon">○</span>
              <span className="viewer-half-text">
                {isError
                  ? 'Viewer unavailable\nRun ended with error'
                  : 'No run selected'}
              </span>
            </div>
          )}
        </div>

        {/* Bottom half: preview image */}
        <div className="viewer-half">
          {latestPreview ? (
            <img
              src={`${backendUrl}${latestPreview}`}
              alt="Preview"
              className="viewer-preview-img"
            />
          ) : (
            <div className="viewer-placeholder-half">
              <span className="viewer-half-icon">▭</span>
              <span className="viewer-half-text">No preview available</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── History table ───
function RunHistory({ runs }: { runs: Run[] }) {
  const activeRunId = useAppStore((s) => s.activeRunId);
  const setActiveRunId = useAppStore((s) => s.setActiveRunId);

  return (
    <div className="history-wrap">
      <div className="history-inner">
        <div className="history-title">HISTORY</div>
        <table className="history-table">
          <thead>
            <tr>
              <th>RUN</th>
              <th>OPTIMIZER</th>
              <th>DENSIFICATION</th>
              <th>PSNR</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => {
              const status = run.status || 'complete';
              const name = (run as any).name || run.id;
              const optimizer = run.params?.optimizer_type || 'Adam';
              const densification = run.params?.densification_strategy || 'Default';
              const psnr = run.metrics?.psnr ? run.metrics.psnr.toFixed(2) : '—';

              return (
                <tr
                  key={run.id}
                  className={activeRunId === run.id ? 'selected' : ''}
                  onClick={() => setActiveRunId(run.id)}
                >
                  <td className="td-run-name">{name}</td>
                  <td>{String(optimizer)}</td>
                  <td>{String(densification)}</td>
                  <td className="td-mono">{psnr}</td>
                  <td>
                    <span className={`table-status-pill ${status}`}>
                      <span className="table-status-dot" />
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Main ───
export function RunsPage() {
  const { data: runs, isLoading } = useRuns();
  const activeRunId = useAppStore((s) => s.activeRunId);
  const setActiveRunId = useAppStore((s) => s.setActiveRunId);
  const [viewerExpanded, setViewerExpanded] = useState(false);
  const [viewingRunId, setViewingRunId] = useState<string | null>(null);

  // Always auto-select a running run; fall back to first run if nothing selected
  useEffect(() => {
    if (!runs || runs.length === 0) return;
    const running = runs.find((r) => r.status === 'running');
    if (running) {
      setActiveRunId(running.id);
    } else if (!activeRunId) {
      setActiveRunId(runs[0].id);
    }
  }, [runs, activeRunId, setActiveRunId]);

  // Clear viewingRunId when active run changes or training starts
  useEffect(() => {
    setViewingRunId(null);
  }, [activeRunId]);

  const activeRun = runs?.find((r) => r.id === activeRunId);
  const hasActiveTraining = runs?.some((r) => r.status === 'running') ?? false;

  return (
    <div className="runs-page">
      <div className={`runs-top${viewerExpanded ? ' viewer-expanded' : ''}`}>
        <div className="runs-main-col">
          {isLoading ? (
            <div className="runs-loading">Loading runs…</div>
          ) : runs?.length ? (
            <ActiveRun run={activeRun} />
          ) : (
            <div className="runs-loading">No runs yet. Start training on the Setup tab.</div>
          )}
        </div>

        <ViewerPanel
          run={activeRun}
          expanded={viewerExpanded}
          onToggleExpand={() => setViewerExpanded((v) => !v)}
          viewingRunId={viewingRunId}
          onStartView={(id) => setViewingRunId(id)}
          hasActiveTraining={hasActiveTraining}
        />
      </div>

      {!isLoading && runs?.length ? <RunHistory runs={runs} /> : null}
    </div>
  );
}
