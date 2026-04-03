import { useEffect, useRef } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useWsStore } from '../store/useWsStore';
import { useQueryClient } from '@tanstack/react-query';

export function useWebSocket() {
  const backendUrl = useAppStore((s) => s.backendUrl);
  const setWsStatus = useAppStore((s) => s.setWsStatus);
  const dispatchMessage = useWsStore((s) => s.dispatchMessage);
  const queryClient = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);
  const retriesRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let mounted = true;

    function connect() {
      if (!mounted) return;

      const wsUrl = backendUrl
        ? backendUrl.replace(/^http/, 'ws') + '/ws'
        : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
      setWsStatus('connecting');

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mounted) return;
        setWsStatus('connected');
        retriesRef.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          dispatchMessage(msg);

          // Invalidate queries on completion events
          if (msg.type === 'run_complete') {
            queryClient.invalidateQueries({ queryKey: ['runs'] });
          }
          if (msg.type === 'job_complete' && msg.jobType === 'download') {
            queryClient.invalidateQueries({ queryKey: ['datasets'] });
          }
        } catch {}
      };

      ws.onclose = () => {
        if (!mounted) return;
        setWsStatus('disconnected');
        scheduleReconnect();
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    function scheduleReconnect() {
      const delay = Math.min(1000 * Math.pow(2, retriesRef.current), 30000);
      retriesRef.current++;
      timerRef.current = setTimeout(connect, delay);
    }

    connect();

    return () => {
      mounted = false;
      clearTimeout(timerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [backendUrl, setWsStatus, dispatchMessage, queryClient]);
}
