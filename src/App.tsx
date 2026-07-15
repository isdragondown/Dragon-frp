import { useState, useEffect } from 'react';
import HomePage from './pages/HomePage';
import DownloadPage from './pages/DownloadPage';
import LogsPage from './pages/LogsPage';
import AboutPage from './pages/AboutPage';
import type { NavPage } from './types';
import './styles/app.css';

const NAV_ITEMS: { id: NavPage; label: string; icon: string }[] = [
  { id: 'home', label: '启动管理', icon: '▶' },
  { id: 'logs', label: '运行日志', icon: '📋' },
  { id: 'download', label: '版本下载', icon: '⬇' },
  { id: 'about', label: '关于', icon: 'ℹ' },
];

export default function App() {
  const [page, setPage] = useState<NavPage>('home');
  const [platform, setPlatform] = useState('darwin');

  useEffect(() => {
    window.electronAPI.getPlatform().then(setPlatform);
  }, []);

  return (
    <div className={`app platform-${platform}`}>
      <header className="titlebar">
        <div className="titlebar-logo">
          <span className="dragon">🐉</span>
          <div>
            <h1>龙龙frp</h1>
            <span>FRP 管理工具</span>
          </div>
        </div>
      </header>

      <div className="app-body">
        <nav className="sidebar">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <main className="content">
          <div className={page === 'home' ? 'page-panel' : 'page-panel page-hidden'}>
            <HomePage onGoDownload={() => setPage('download')} />
          </div>
          <div className={page === 'logs' ? 'page-panel' : 'page-panel page-hidden'}>
            <LogsPage active={page === 'logs'} />
          </div>
          <div className={page === 'download' ? 'page-panel' : 'page-panel page-hidden'}>
            <DownloadPage />
          </div>
          <div className={page === 'about' ? 'page-panel' : 'page-panel page-hidden'}>
            <AboutPage />
          </div>
        </main>
      </div>
    </div>
  );
}
