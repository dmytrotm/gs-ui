# Gaussian Splatting Web Interface

A web-based research tool for managing 3D Gaussian Splatting training on a remote GPU server. Built with **Vite + React + TypeScript** (frontend) and a **Python aiohttp** API backend.

## Architecture

```
┌─────────────────────────────────┐      ┌───────────────────────────────────┐
│  Frontend (gs-ui/)              │      │  Backend (gaussian-splatting/)    │
│  Vite + React + TypeScript      │      │  Python aiohttp server           │
│                                 │      │                                  │
│  :5173 (dev) or static dist/    │─────▶│  :8765  API + WebSocket          │
│                                 │      │  :8080  viser 3D viewer (train)  │
└─────────────────────────────────┘      └───────────────────────────────────┘
```

| Port  | Service                          |
|-------|----------------------------------|
| 5173  | Vite dev server (frontend)       |
| 8765  | `server.py` — REST API + WS      |
| 8080  | viser 3D viewer (starts during training) |

---

## Quick Start

### Prerequisites

| Requirement | Version | Notes |
|-------------|---------|-------|
| Python      | 3.10+   | with pip |
| Node.js     | 18+     | with npm |
| CUDA        | 12.x    | driver + toolkit |
| GPU         | CC 7.0+ | 24 GB VRAM recommended |
| ffmpeg      | any     | for video upload pipeline |
| COLMAP      | any     | for video → SfM pipeline |

### 1. Install Backend (one-time)

```bash
cd /path/to/gaussian-splatting

# Run the automated setup script (installs PyTorch, CUDA submodules, dependencies)
bash setup.sh
```

This does the following:
- Initializes git submodules
- Installs PyTorch 2.6 + CUDA 12.4
- Installs all Python dependencies from `requirements.txt`
- Compiles the CUDA submodules (`diff-gaussian-rasterization`, `simple-knn`, `fused-ssim`)

### 2. Start the Backend

```bash
cd /path/to/gaussian-splatting
python server.py
```

You should see:
```
Starting Gaussian Splatting API server on 0.0.0.0:8765
  DATA_DIR:    /path/to/gaussian-splatting/data
  OUTPUT_DIR:  /path/to/gaussian-splatting/output
  VIEWER_PORT: 8080
======== Running on http://0.0.0.0:8765 ========
```

Verify it's working:
```bash
curl http://localhost:8765/api/health
# → {"ok": true, "gpu": true, "gpu_name": "NVIDIA GeForce RTX 3090"}
```

### 3. Install Frontend (one-time)

```bash
cd /path/to/gs-ui
npm install
```

### 4. Start the Frontend

**Option A — Development (hot reload):**
```bash
cd /path/to/gs-ui
npm run dev -- --host 0.0.0.0 --port 5173
```

Open your browser to `http://<server-ip>:5173`

**Option B — Production build:**
```bash
cd /path/to/gs-ui
npm run build
# Serve dist/ with nginx or any static file server
```

### 5. Connect & Use

1. Open the UI in your browser
2. Click **Settings** (top-right)
3. Set **Backend URL** to `http://<server-ip>:8765` (defaults to `http://localhost:8765`)
4. The status dot should turn **green** (WebSocket connected)
5. Go to the **Setup** page → select a dataset/scene → configure parameters → **Start training**
6. Switch to the **Runs** page to monitor progress, live metrics, and renders

---

## Backend Environment Variables

All optional — sensible defaults are provided.

| Variable       | Default                      | Description                            |
|----------------|------------------------------|----------------------------------------|
| `DATA_DIR`     | `./data`                     | Dataset storage directory              |
| `OUTPUT_DIR`   | `./output`                   | Training output directory              |
| `HOST`         | `0.0.0.0`                    | Server bind address                    |
| `PORT`         | `8765`                       | API server port                        |
| `COLMAP_BIN`   | `colmap`                     | Path to COLMAP binary                  |
| `VIEWER_PORT`  | `8080`                       | viser 3D viewer port (0 = disabled)    |

Example with custom paths:
```bash
DATA_DIR=/mnt/data OUTPUT_DIR=/mnt/output python server.py
```

---

## API Endpoints

| Method | Endpoint                   | Description                |
|--------|----------------------------|----------------------------|
| GET    | `/api/health`              | Server + GPU status        |
| GET    | `/api/datasets`            | List all datasets          |
| POST   | `/api/datasets/download`   | Download a canonical dataset |
| POST   | `/api/upload`              | Upload video → COLMAP pipeline |
| POST   | `/api/runs`                | Start a training run       |
| GET    | `/api/runs`                | List all runs              |
| GET    | `/api/runs/{id}`           | Get run details            |
| GET    | `/api/runs/{id}/renders`   | List rendered images       |
| GET    | `/api/jobs/{id}`           | Get job status             |
| WS     | `/ws`                      | Real-time progress updates |

---

## UI Pages

### Setup Page
- **Source panel**: Browse canonical datasets (MipNeRF 360, BiLARF, Zip-NeRF) or upload a video
- **Parameters panel**: Configure optimizer, densification strategy, iterations, SH degree, and experimental features (Cauchy activation/loss, entropy regularization)
- **Start training**: Launches a training run and redirects to the Runs page

### Runs Page
- **Active run**: Live progress bar, loss/PSNR/VRAM metrics, embedded 3D viewer (viser iframe), preview images
- **History**: Table of all past runs with expandable details, metrics, and render gallery

---

## Nginx Production Config

To serve the full stack on port 80:

```nginx
server {
    listen 80;

    # Static frontend
    location / {
        root /path/to/gs-ui/dist;
        try_files $uri $uri/ /index.html;
    }

    # API + WebSocket proxy
    location /api/ {
        proxy_pass http://127.0.0.1:8765;
        proxy_set_header Host $host;
    }

    location /ws {
        proxy_pass http://127.0.0.1:8765;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    location /renders/ {
        proxy_pass http://127.0.0.1:8765;
    }

    # viser 3D viewer
    location /viewer/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Status dot stays red | Check `server.py` is running and Backend URL is correct in Settings |
| "CUDA not available" error | Ensure NVIDIA driver + CUDA toolkit are installed; run `nvidia-smi` |
| Port already in use | Kill the existing process: `lsof -ti:8765 \| xargs kill` |
| "No module named 'diff_gaussian_rasterization'" | Re-run `bash setup.sh` from the `gaussian-splatting` directory |
| 3D viewer iframe is blank | Port 8080 may be blocked; check `VIEWER_PORT` env var |
| Upload video fails | Ensure `ffmpeg` and `colmap` are installed and on `$PATH` |

---

## Tech Stack

**Frontend:**
- [Vite](https://vite.dev/) 8 — build tool
- [React](https://react.dev/) 19 — UI framework
- [TypeScript](https://www.typescriptlang.org/) 5.9
- [React Router](https://reactrouter.com/) 7 — client-side routing (HashRouter)
- [TanStack React Query](https://tanstack.com/query) 5 — server state management
- [Zustand](https://zustand.docs.pmnd.rs/) 5 — client state management

**Backend:**
- [aiohttp](https://docs.aiohttp.org/) — async HTTP server + WebSocket
- [PyTorch](https://pytorch.org/) 2.6 + CUDA 12.4
- [viser](https://viser.studio/) — 3D Gaussian viewer
