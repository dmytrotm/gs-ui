import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8765',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:8765',
        ws: true,
      },
      '/renders': {
        target: 'http://localhost:8765',
        changeOrigin: true,
      },
      '/datasets': {
        target: 'http://localhost:8765',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:8765',
        changeOrigin: true,
      },
      // Viser Assets Proxy
      '/assets': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
      // Viser HTML Proxy
      '/viewer': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        ws: true,
        rewrite: (path: string) => path.replace(/^\/viewer/, '/'),
      },
      // Viser WebSocket Proxy
      '/viewer_ws': {
        target: 'ws://localhost:8081',
        changeOrigin: true,
        ws: true,
        rewrite: (path: string) => path.replace(/^\/viewer_ws/, '/'),
      },
    },
  },
})
