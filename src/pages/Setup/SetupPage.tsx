import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDatasets, useDownloadDataset } from '../../api/datasets';
import type { Dataset } from '../../api/datasets';
import { useStartRun } from '../../api/runs';
import { useAppStore } from '../../store/useAppStore';
import { useWsStore } from '../../store/useWsStore';
import type { JobProgress } from '../../store/useWsStore';
import { PARAMS } from '../../config/params';
import type { ParamConfig } from '../../config/params';

import './SetupPage.css';

// ─── COLMAP stepper ───
const COLMAP_STEPS = [
  { key: 'extract_frames', label: 'Extract frames' },
  { key: 'feature_extraction', label: 'Feature extraction' },
  { key: 'feature_matching', label: 'Feature matching' },
  { key: 'reconstruction', label: 'Sparse reconstruction' },
  { key: 'convert_model', label: 'Convert model' },
];

function ColmapStepper({ jobId }: { jobId: string | null }) {
  const job = useWsStore((s) => (jobId ? s.jobs[jobId] : null)) as JobProgress | null;

  return (
    <div className="colmap-stepper">
      {COLMAP_STEPS.map((step) => {
        let state: 'pending' | 'active' | 'complete' | 'error' = 'pending';
        if (job) {
          const stepIdx = COLMAP_STEPS.findIndex((s) => s.key === step.key);
          const currentIdx = COLMAP_STEPS.findIndex((s) => s.key === job.step);
          if (job.status === 'complete' || stepIdx < currentIdx) state = 'complete';
          else if (stepIdx === currentIdx && job.status === 'error') state = 'error';
          else if (stepIdx === currentIdx) state = 'active';
        }

        return (
          <div key={step.key} className={`colmap-step ${state}`}>
            <div className={`colmap-step-icon ${state}`}>
              {state === 'pending' && '○'}
              {state === 'active' && <span className="animate-spin">◐</span>}
              {state === 'complete' && '✓'}
              {state === 'error' && '✗'}
            </div>
            <span className="colmap-step-label">{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Dataset panel ───
function DatasetPanel() {
  const { data: datasets, isLoading } = useDatasets();
  const downloadMut = useDownloadDataset();
  const selectedSource = useAppStore((s) => s.selectedSource);
  const setSelectedSource = useAppStore((s) => s.setSelectedSource);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [downloadingJobs, setDownloadingJobs] = useState<Record<string, string>>({});

  const handleDownload = async (ds: Dataset) => {
    const result = await downloadMut.mutateAsync(ds.id);
    setDownloadingJobs((prev) => ({ ...prev, [ds.id]: result.job_id }));
  };

  const handleSceneSelect = (ds: Dataset, scene: string) => {
    const dirMap: Record<string, string> = {
      mipnerf360: '360_v2',
      mipnerf360_extra: '360_v2',
      bilarf_data: 'bilarf',
      zipnerf: 'zipnerf',
    };
    let base = dirMap[ds.id] || ds.id;
    if (ds.type === 'upload') {
      base = 'uploads';
    }
    setSelectedSource({
      datasetId: ds.id,
      datasetName: ds.name,
      scene,
      sourcePath: `${base}/${scene}`,
      type: ds.type,
      videoUrl: ds.video_url,
      thumbnailUrl: ds.thumbnails?.[scene],
    });
  };

  if (isLoading) return <div className="text-muted">Loading datasets…</div>;

  return (
    <div className="dataset-list">
      {(datasets || []).map((ds) => (
        <div key={ds.id}>
          <div
            className={`dataset-row ${expandedId === ds.id ? 'expanded' : ''}`}
            onClick={() => ds.available && setExpandedId(expandedId === ds.id ? null : ds.id)}
          >
            <div className="dataset-row-left">
              <span className="dataset-name">{ds.name}</span>
              <span className={`dataset-badge ${ds.available ? 'available' : 'unavailable'}`}>
                {ds.available ? `${ds.scenes.length} scenes` : 'not downloaded'}
              </span>
            </div>
            {!ds.available && (
              <button
                className="dataset-download-btn"
                onClick={(e) => { e.stopPropagation(); handleDownload(ds); }}
                disabled={!!downloadingJobs[ds.id]}
              >
                {downloadingJobs[ds.id] ? 'Downloading…' : 'Download'}
              </button>
            )}
          </div>
          {downloadingJobs[ds.id] && <DownloadProgress jobId={downloadingJobs[ds.id]} />}
          {expandedId === ds.id && ds.available && (
            <div className="scene-picker">
              <div className="scene-pills">
                {ds.scenes.map((scene) => (
                  <button
                    key={scene}
                    className={`scene-pill ${selectedSource?.scene === scene && selectedSource?.datasetId === ds.id ? 'selected' : ''}`}
                    onClick={() => handleSceneSelect(ds, scene)}
                  >
                    {scene}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function DownloadProgress({ jobId }: { jobId: string }) {
  const job = useWsStore((s) => s.jobs[jobId]) as JobProgress | undefined;
  const pct = job?.percent ?? 0;

  return (
    <div className="dataset-download-progress">
      <div className="dataset-download-progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

// ─── Upload panel ───
function UploadPanel() {
  const [dragOver, setDragOver] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [colmapJobId, setColmapJobId] = useState<string | null>(null);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStats, setUploadStats] = useState<{ elapsed: number; eta: number; speed: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const setSelectedSource = useAppStore((s) => s.setSelectedSource);
  const colmapJob = useWsStore((s) => (colmapJobId ? s.jobs[colmapJobId] : null)) as JobProgress | null;

  const handleFile = async (file: File) => {
    setUploadedFile(file.name);
    setIsUploading(true);
    setUploadProgress(0);
    setUploadStats({ elapsed: 0, eta: Infinity, speed: 0 });
    setUploadError(null);
    setColmapJobId(null);
    setUploadId(null);

    const formData = new FormData();
    formData.append('file', file);

    const startTime = Date.now();
    const xhr = new XMLHttpRequest();
    const backendUrl = useAppStore.getState().backendUrl;
    const targetUrl = backendUrl ? `${backendUrl}/api/upload` : '/api/upload';
    
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const percentComplete = (event.loaded / event.total) * 100;
        setUploadProgress(percentComplete);
        
        const timeElapsed = (Date.now() - startTime) / 1000;
        const uploadSpeed = timeElapsed > 0 ? event.loaded / timeElapsed : 0;
        const timeRemaining = uploadSpeed > 0 ? (event.total - event.loaded) / uploadSpeed : Infinity;
        
        setUploadStats({
          elapsed: timeElapsed,
          eta: timeRemaining,
          speed: uploadSpeed
        });
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const result = JSON.parse(xhr.responseText);
          setColmapJobId(result.job_id);
          setUploadId(result.upload_id);
        } catch (e: any) {
          setUploadError('Invalid response from server');
        }
      } else {
        setUploadError(`Upload failed: ${xhr.statusText}`);
      }
      setIsUploading(false);
      setUploadProgress(null);
      setUploadStats(null);
    };

    xhr.onerror = () => {
      setUploadError('Network error during upload');
      setIsUploading(false);
      setUploadProgress(null);
      setUploadStats(null);
    };

    xhr.open('POST', targetUrl, true);
    xhr.send(formData);
  };

  const handleClear = () => {
    setUploadedFile(null);
    setColmapJobId(null);
    setUploadId(null);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Auto-select as source when COLMAP completes
  const didAutoSelect = useRef(false);
  useEffect(() => {
    if (colmapJob?.status === 'complete' && uploadId && !didAutoSelect.current) {
      didAutoSelect.current = true;
      setSelectedSource({
        datasetId: `upload_${uploadId}`,
        datasetName: uploadedFile || uploadId,
        scene: uploadId,
        sourcePath: `uploads/${uploadId}`,
        type: 'upload',
      });
    }
  }, [colmapJob?.status, uploadId, uploadedFile, setSelectedSource]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, []);

  return (
    <div>
      <div
        className={`upload-zone ${dragOver ? 'drag-over' : ''} ${isUploading ? 'disabled' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={isUploading ? undefined : onDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        style={{ opacity: isUploading ? 0.5 : 1, cursor: isUploading ? 'not-allowed' : 'pointer' }}
      >
        <div className="upload-zone-icon">⬆</div>
        <div className="upload-zone-text">Drop video file or click to browse</div>
        <div className="upload-zone-hint">mp4 · mov · avi · mkv</div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".mp4,.mov,.avi,.mkv"
          style={{ display: 'none' }}
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
      </div>

      {uploadedFile && (
        <div className="upload-file-info" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>📎 {uploadedFile}</span>
            {(!isUploading && (colmapJob?.status === 'error' || uploadError)) && (
              <button 
                onClick={handleClear} 
                style={{ background: 'transparent', border: '1px solid currentColor', color: 'inherit', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
              >
                Start over / Retry
              </button>
            )}
          </div>
          {isUploading && uploadProgress !== null && uploadStats !== null && (
            <div style={{ fontSize: '0.9em', color: '#666', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 600 }}>Uploading... {uploadProgress.toFixed(1)}%</span>
                <span style={{ fontSize: '0.85em' }}>
                  {(uploadStats.speed / 1024 / 1024).toFixed(2)} MB/s
                </span>
              </div>
              <div style={{ width: '100%', height: '6px', background: '#e0e0e0', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${uploadProgress}%`, height: '100%', background: 'var(--accent)', transition: 'width 0.2s' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85em', color: '#888' }}>
                <span>Elapsed: {Math.floor(uploadStats.elapsed)}s</span>
                <span>ETA: {isFinite(uploadStats.eta) ? Math.ceil(uploadStats.eta) + 's' : '...'}</span>
              </div>
            </div>
          )}
          {isUploading && uploadProgress === null && (
            <div style={{ fontSize: '0.9em', color: '#666', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="animate-spin">◐</span> Initializing file... This may take a minute.
            </div>
          )}
          {uploadError && <div style={{ color: 'red', fontSize: '0.9em' }}>Error: {uploadError}</div>}
        </div>
      )}

      {colmapJobId && <ColmapStepper jobId={colmapJobId} />}
    </div>
  );
}

// ─── Params panel ───
function ParamsPanel({
  values,
  onChange,
}: {
  values: Record<string, string | number | boolean>;
  onChange: (key: string, value: string | number | boolean) => void;
}) {
  return (
    <div className="params-list">
      {PARAMS.map((param) => (
        <ParamControl key={param.key} param={param} value={values[param.key]} onChange={onChange} />
      ))}
    </div>
  );
}

function ParamControl({
  param,
  value,
  onChange,
}: {
  param: ParamConfig;
  value: string | number | boolean;
  onChange: (key: string, value: string | number | boolean) => void;
}) {
  if (param.type === 'select') {
    return (
      <div className="param-group">
        <div className="param-label">{param.label}</div>
        <div className="pill-selector">
          {param.options!.map((opt) => (
            <button
              key={opt.value}
              className={`pill-option ${String(value) === opt.value ? 'selected' : ''}`}
              onClick={() => onChange(param.key, opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="param-description">{param.description}</div>
      </div>
    );
  }

  if (param.type === 'toggle') {
    return (
      <div className="param-group">
        <div
          className="toggle-switch"
          onClick={() => onChange(param.key, !value)}
        >
          <div className={`toggle-track ${value ? 'on' : ''}`}>
            <div className="toggle-thumb" />
          </div>
          <span className="toggle-label-text">{param.label}</span>
        </div>
        <div className="param-description">{param.description}</div>
      </div>
    );
  }

  // number
  return (
    <div className="param-group">
      <div className="param-label">{param.label}</div>
      <input
        type="number"
        value={value as number}
        min={param.min}
        max={param.max}
        step={param.step}
        onChange={(e) => onChange(param.key, Number(e.target.value))}
      />
      <div className="param-description">{param.description}</div>
    </div>
  );
}

// ─── Main Setup Page ───
export function SetupPage() {
  const navigate = useNavigate();
  const selectedSource = useAppStore((s) => s.selectedSource);
  const setSelectedSource = useAppStore((s) => s.setSelectedSource);
  const setActiveRunId = useAppStore((s) => s.setActiveRunId);
  const startRun = useStartRun();
  const [showUpload, setShowUpload] = useState(false);

  const [paramValues, setParamValues] = useState<Record<string, string | number | boolean>>(() => {
    const init: Record<string, string | number | boolean> = {};
    PARAMS.forEach((p) => { init[p.key] = p.default; });
    return init;
  });

  const handleParamChange = (key: string, value: string | number | boolean) => {
    setParamValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleStart = async () => {
    if (!selectedSource) return;

    try {
      const result = await startRun.mutateAsync({
        name: selectedSource.datasetName,
        source_path: selectedSource.sourcePath,
        scene: '',
        optimizer_type: String(paramValues.optimizer_type),
        densification_strategy: String(paramValues.densification_strategy),
        cauchy_activation: Boolean(paramValues.cauchy_activation),
        cauchy_loss: Boolean(paramValues.cauchy_loss),
        entropy_reg: Boolean(paramValues.entropy_reg),
        iterations: Number(paramValues.iterations),
        sh_degree: Number(paramValues.sh_degree),
        white_background: Boolean(paramValues.white_background),
      });
      setActiveRunId(result.run_id);
      navigate('/runs');
    } catch (e: any) {
      alert(e.message || 'Failed to start run');
      console.error('Failed to start run:', e);
    }
  };

  return (
    <div className="setup-page">
      {/* LEFT: Source */}
      <div className="setup-source">
        <div className="setup-source-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Datasets</span>
          <button 
            onClick={() => setShowUpload(!showUpload)}
            style={{ 
              padding: '6px 14px', 
              borderRadius: '20px', 
              background: showUpload ? '#444' : '#3b82f6', 
              color: '#fff', 
              border: 'none', 
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center', 
              fontSize: '0.9rem', 
              fontWeight: 600,
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              transition: 'background 0.2s'
            }}
            title={showUpload ? "Collapse upload panel" : "Upload new video dataset"}
          >
            {showUpload ? 'Close' : '+ Upload video'}
          </button>
        </div>

        {showUpload && (
          <div style={{ marginBottom: '16px' }}>
            <UploadPanel />
          </div>
        )}
        
        <DatasetPanel />

        {selectedSource && (
          <div className="selected-source-strip">
            <div className="selected-source-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {(selectedSource.thumbnailUrl || selectedSource.videoUrl) && (
                  <div style={{ height: '60px', width: '106px', borderRadius: '4px', background: '#000', overflow: 'hidden' }}>
                    {selectedSource.videoUrl ? (
                      <video 
                        src={`${useAppStore.getState().backendUrl}${selectedSource.videoUrl}`} 
                        poster={selectedSource.thumbnailUrl ? `${useAppStore.getState().backendUrl}${selectedSource.thumbnailUrl}` : undefined}
                        autoPlay 
                        loop 
                        muted 
                        playsInline
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : selectedSource.thumbnailUrl ? (
                      <img 
                        src={`${useAppStore.getState().backendUrl}${selectedSource.thumbnailUrl}`} 
                        alt="Scene thumbnail" 
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : null}
                  </div>
                )}
                <div>
                  <div className="selected-source-label">Source:</div>
                  <div className="selected-source-value">
                    {selectedSource.datasetName} / {selectedSource.scene}
                  </div>
                </div>
              </div>
              <button className="selected-source-clear" onClick={() => setSelectedSource(null)}>
                ×
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Params */}
      <div className="setup-params">
        <div className="setup-params-header">Parameters</div>
        <ParamsPanel values={paramValues} onChange={handleParamChange} />

        <div className="start-training-section">
          <button
            className="start-training-btn"
            disabled={!selectedSource || startRun.isPending}
            onClick={handleStart}
          >
            {startRun.isPending ? 'Starting…' : 'Start training →'}
          </button>
        </div>
      </div>
    </div>
  );
}
