import { NavLink } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import './TopBar.css';

export function StatusDot({ status }: { status: string }) {
  return <div className={`status-dot ${status}`} title={status} />;
}

export function TopBar() {
  const wsStatus = useAppStore((s) => s.wsStatus);
  const toggleSettings = useAppStore((s) => s.toggleSettingsPanel);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="topbar-title">
          gaussian-splatting <span>/ ui</span>
        </div>
        <nav className="topbar-nav">
          <NavLink to="/setup" className={({ isActive }) => isActive ? 'active' : ''}>
            Setup
          </NavLink>
          <NavLink to="/runs" className={({ isActive }) => isActive ? 'active' : ''}>
            Runs
          </NavLink>
        </nav>
      </div>
      <div className="topbar-right">
        <StatusDot status={wsStatus} />
        <button className="topbar-settings-btn" onClick={toggleSettings}>
          Settings
        </button>
      </div>
    </header>
  );
}
