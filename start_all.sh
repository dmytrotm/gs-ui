#!/bin/bash
pkill -9 -f "server.py" 2>/dev/null
pkill -9 -f "train.py" 2>/dev/null
pkill -9 -f "vite" 2>/dev/null

echo "Starting Backend (8765)..."
cd /workspace/gaussian-splatting
nohup python3 -u server.py >> /workspace/logs/backend.log 2>&1 &

echo "Starting Frontend (5173)..."
cd /workspace/gs-ui
nohup npx vite --host 0.0.0.0 --port 5173 >> /workspace/logs/frontend.log 2>&1 &

echo "All services started."
