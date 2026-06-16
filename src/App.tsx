import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './components/Layout';
import { SetupPage } from './pages/Setup/SetupPage';
import { RunsPage } from './pages/Runs/RunsPage';
import { useWebSocket } from './hooks/useWebSocket';
import './styles/design-system.css';
import './styles/global.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10000,
      refetchOnWindowFocus: false,
    },
  },
});

function WebSocketProvider({ children }: { children: React.ReactNode }) {
  useWebSocket();
  return <>{children}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WebSocketProvider>
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Navigate to="/setup" replace />} />
              <Route path="/setup" element={<SetupPage />} />
              <Route path="/runs" element={<RunsPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </WebSocketProvider>
    </QueryClientProvider>
  );
}

export default App;
