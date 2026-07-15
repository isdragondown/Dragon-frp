import { useState, useEffect, useCallback } from 'react';
import type { FrpRelease, InstalledVersion, DownloadProgress } from '../types';

function formatSize(bytes: number): string {
  if (bytes === 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function DownloadPage() {
  const [releases, setReleases] = useState<FrpRelease[]>([]);
  const [installed, setInstalled] = useState<InstalledVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState('');
  const [selectedArch, setSelectedArch] = useState<'amd64' | 'arm64'>('arm64');
  const [systemArch, setSystemArch] = useState<'amd64' | 'arm64'>('arm64');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [releaseList, installedList, arch] = await Promise.all([
        window.electronAPI.getReleases(),
        window.electronAPI.getInstalledVersions(),
        window.electronAPI.getSystemArch(),
      ]);
      setReleases(releaseList);
      setInstalled(installedList);
      const sysArch = arch as 'amd64' | 'arm64';
      setSystemArch(sysArch);
      setSelectedArch(sysArch);
      if (releaseList.length > 0) {
        setSelectedVersion((prev) => prev || releaseList[0].version);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败，请检查网络连接');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const unsubscribe = window.electronAPI.onDownloadProgress((p) => {
      setProgress(p);
      if (p.status === 'done' || p.status === 'error') {
        setDownloading(false);
        if (p.status === 'done') {
          window.electronAPI.getInstalledVersions().then(setInstalled);
        }
      }
    });
    return unsubscribe;
  }, []);

  const isInstalled = (version: string, arch: string) =>
    installed.some((v) => v.version === version && v.arch === arch);

  const handleDownload = async () => {
    if (!selectedVersion) return;
    setDownloading(true);
    setProgress(null);
    setError('');

    const result = await window.electronAPI.downloadFrp(selectedVersion, selectedArch);
    if (!result.success) {
      setError(result.error || '下载失败');
      setDownloading(false);
    }
  };

  const handleDelete = async (version: string, arch: string) => {
    await window.electronAPI.deleteVersion(version, arch);
    setInstalled(await window.electronAPI.getInstalledVersions());
  };

  const selectedRelease = releases.find((r) => r.version === selectedVersion);
  const selectedAsset = selectedRelease?.assets.find((a) => a.name.includes(`_${selectedArch}.`));

  return (
    <>
      {error && <div className="error-banner">{error}</div>}

      <section className="section">
        <div className="section-header">
          <h2>下载 FRP</h2>
          <button className="btn-refresh" onClick={loadData} disabled={loading}>
            刷新
          </button>
        </div>
        <div className="section-body">
          {loading ? (
            <div className="loading">
              <div className="spinner" />
              正在从 GitHub 获取版本列表...
            </div>
          ) : (
            <>
              <div className="download-form">
                <div className="form-group">
                  <label>选择版本</label>
                  <select
                    value={selectedVersion}
                    onChange={(e) => setSelectedVersion(e.target.value)}
                    disabled={downloading}
                  >
                    {releases.map((r) => (
                      <option key={r.tag} value={r.version}>
                        v{r.version}
                        {r === releases[0] ? ' (最新)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>架构</label>
                  <select
                    value={selectedArch}
                    onChange={(e) => setSelectedArch(e.target.value as 'amd64' | 'arm64')}
                    disabled={downloading}
                  >
                    <option value="arm64">Apple Silicon (arm64)</option>
                    <option value="amd64">Intel (amd64)</option>
                  </select>
                  <span className="arch-hint">
                    当前系统: {systemArch === 'arm64' ? 'Apple Silicon' : 'Intel'}
                  </span>
                </div>

                <button
                  className="btn btn-primary"
                  onClick={handleDownload}
                  disabled={downloading || isInstalled(selectedVersion, selectedArch)}
                >
                  {isInstalled(selectedVersion, selectedArch)
                    ? '已安装'
                    : downloading
                      ? '下载中...'
                      : '下载并安装'}
                </button>
              </div>

              {selectedAsset && !isInstalled(selectedVersion, selectedArch) && (
                <p className="progress-text" style={{ marginTop: 12 }}>
                  文件: {selectedAsset.name} · {formatSize(selectedAsset.size)}
                </p>
              )}

              {progress && downloading && (
                <>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
                  </div>
                  <p className="progress-text">
                    {progress.status === 'extracting'
                      ? progress.message || '正在解压...'
                      : progress.total > 0
                        ? `下载中 ${formatSize(progress.downloaded)} / ${formatSize(progress.total)} (${progress.percent}%)`
                        : '准备下载...'}
                  </p>
                </>
              )}
            </>
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-header">
          <h2>已安装版本</h2>
          <span className="badge">{installed.length} 个</span>
        </div>
        <div className="section-body">
          {installed.length === 0 ? (
            <div className="empty-state">
              <div className="emoji">📦</div>
              <p>还没有安装任何版本</p>
              <p style={{ fontSize: 12, marginTop: 4 }}>选择上方版本并点击下载</p>
            </div>
          ) : (
            <div className="version-list">
              {installed.map((v) => (
                <div key={`${v.version}_${v.arch}`} className="version-item">
                  <div className="version-info">
                    <span className="version-tag">v{v.version}</span>
                    <span className="version-meta">
                      {v.arch === 'arm64' ? 'Apple Silicon' : 'Intel'} · 安装于{' '}
                      {formatDate(v.installedAt)}
                    </span>
                  </div>
                  <div className="version-actions">
                    <span className="badge badge-installed">已安装</span>
                    <button
                      className="btn btn-danger"
                      onClick={() => handleDelete(v.version, v.arch)}
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
