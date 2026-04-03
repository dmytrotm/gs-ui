import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { SettingsPanel } from './SettingsPanel';
import './Layout.css';

export function Layout() {
  return (
    <div className="layout">
      <TopBar />
      <main className="layout-content">
        <Outlet />
      </main>
      <SettingsPanel />
    </div>
  );
}
