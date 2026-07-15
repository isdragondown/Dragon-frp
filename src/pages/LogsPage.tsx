import { useState, useEffect, useCallback, useRef } from 'react';
import type { FrpProfile, LogSessionMeta, LogSession, FrpLogEntry } from '../types';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDuration(start: string, end?: string): string {
  const startMs = new Date(start).getTime();
  const endMs = end ? new Date(end).getTime() : Date.now();
  const seconds = Math.floor((endMs - startMs) / 1000);
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const remainSec = seconds % 60;
  if (minutes < 60) return `${minutes}分${remainSec}秒`;
  const hours = Math.floor(minutes / 60);
  const remainMin = minutes % 60;
  return `${hours}时${remainMin}分`;
}

function statusLabel(status: LogSessionMeta['status']): string {
  switch (status) {
    case 'running':
      return '运行中';
    case 'stopped':
      return '已停止';
    case 'exited':
      return '已退出';
    case 'error':
      return '异常';
    default:
      return status;
  }
}

interface LogsPageProps {
  active: boolean;
}

export default function LogsPage({ active }: LogsPageProps) {
  const [profiles, setProfiles] = useState<FrpProfile[]>([]);
  const [sessions, setSessions] = useState<LogSessionMeta[]>([]);
  const [filterProfileId, setFilterProfileId] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [sessionDetail, setSessionDetail] = useState<LogSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const selectedSessionIdRef = useRef<string | null>(null);

  selectedSessionIdRef.current = selectedSessionId;

  const loadSessions = useCallback(async () => {
    const list = await window.electronAPI.getLogSessions(filterProfileId || undefined);
    setSessions(list);
    return list;
  }, [filterProfileId]);

  const loadSessionDetail = useCallback(async (sessionId: string) => {
    const detail = await window.electronAPI.getLogSession(sessionId);
    if (detail && selectedSessionIdRef.current === sessionId) {
      setSessionDetail(detail);
    }
    return detail;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [profileList, sessionList] = await Promise.all([
      window.electronAPI.getProfiles(),
      window.electronAPI.getLogSessions(filterProfileId || undefined),
    ]);
    setProfiles(profileList);
    setSessions(sessionList);
    setLoading(false);
    return sessionList;
  }, [filterProfileId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedSessionId && sessions.length > 0) {
      const running = sessions.find((s) => s.status === 'running');
      if (running) setSelectedSessionId(running.id);
    }
  }, [sessions, selectedSessionId]);

  useEffect(() => {
    if (!selectedSessionId) {
      setSessionDetail(null);
      return;
    }
    loadSessionDetail(selectedSessionId);
  }, [selectedSessionId, loadSessionDetail]);

  useEffect(() => {
    const unsubscribe = window.electronAPI.onFrpLog(async (entry: FrpLogEntry) => {
      if (entry.line.startsWith('__PROCESS_EXIT__')) {
        await loadSessions();
        if (selectedSessionIdRef.current === entry.sessionId) {
          await loadSessionDetail(entry.sessionId);
        }
        return;
      }

      setSessions((prev) =>
        prev.map((s) =>
          s.id === entry.sessionId ? { ...s, lineCount: s.lineCount + 1 } : s
        )
      );

      if (selectedSessionIdRef.current !== entry.sessionId) return;

      setSessionDetail((prev) => {
        if (!prev || prev.id !== entry.sessionId) {
          loadSessionDetail(entry.sessionId);
          return prev;
        }
        const last = prev.entries[prev.entries.length - 1];
        if (
          last &&
          last.timestamp === entry.timestamp &&
          last.line === entry.line &&
          last.type === entry.type
        ) {
          return prev;
        }
        return {
          ...prev,
          lineCount: prev.lineCount + 1,
          entries: [...prev.entries, entry],
        };
      });
    });
    return unsubscribe;
  }, [loadSessions, loadSessionDetail]);

  useEffect(() => {
    if (sessionDetail?.status !== 'running') return;
    const interval = setInterval(async () => {
      if (!selectedSessionIdRef.current) return;
      await loadSessionDetail(selectedSessionIdRef.current);
      await loadSessions();
    }, 1500);
    return () => clearInterval(interval);
  }, [sessionDetail?.status, sessionDetail?.id, loadSessionDetail, loadSessions]);

  useEffect(() => {
    if (!active) return;
    loadSessions();
    if (selectedSessionIdRef.current) {
      loadSessionDetail(selectedSessionIdRef.current);
    }
  }, [active, loadSessions, loadSessionDetail]);

  const handleSelectSession = (sessionId: string) => {
    setSelectedSessionId(sessionId);
  };

  const handleDeleteSession = async (sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (session?.status === 'running') {
      setError('运行中的日志无法删除，请先停止对应配置');
      return;
    }
    if (!confirm('确定删除这条历史日志吗？')) return;
    setError('');
    const result = await window.electronAPI.deleteLogSession(sessionId);
    if (!result.success) {
      setError(result.error || '删除失败');
      return;
    }
    if (selectedSessionId === sessionId) {
      setSelectedSessionId(null);
      setSessionDetail(null);
    }
    await loadSessions();
  };

  const handleClearAll = async () => {
    const runningCount = sessions.filter((s) => s.status === 'running').length;
    const msg = filterProfileId
      ? '确定清空该配置的历史日志吗？（运行中的日志将保留）'
      : '确定清空全部历史日志吗？（运行中的日志将保留）';
    if (!confirm(msg)) return;
    setError('');
    const result = await window.electronAPI.clearLogSessions(filterProfileId || undefined);
    if (result.deleted === 0 && runningCount > 0) {
      setError('没有可删除的日志，运行中的日志需先停止对应配置');
      return;
    }
    if (result.skipped > 0) {
      setError(`已删除 ${result.deleted} 条，${result.skipped} 条运行中的日志已保留`);
    }
    if (selectedSessionId && sessions.find((s) => s.id === selectedSessionId)?.status !== 'running') {
      setSelectedSessionId(null);
      setSessionDetail(null);
    }
    await loadSessions();
  };

  return (
    <div className="logs-page-wrap">
      {error && <div className="error-banner">{error}</div>}

      <div className="logs-page">
        <section className="section logs-sidebar">
          <div className="section-header">
            <h2>历史记录</h2>
            <div className="logs-header-actions">
              <button className="btn-refresh" onClick={loadData}>
                刷新
              </button>
              {sessions.length > 0 && (
                <button className="btn-refresh btn-danger-text" onClick={handleClearAll}>
                  清空
                </button>
              )}
            </div>
          </div>
          <div className="section-body logs-sidebar-body">
            <div className="form-group">
              <label>筛选配置</label>
              <select
                value={filterProfileId}
                onChange={(e) => {
                  setFilterProfileId(e.target.value);
                  setSelectedSessionId(null);
                }}
              >
                <option value="">全部配置</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="loading">
                <div className="spinner" />
                加载中...
              </div>
            ) : sessions.length === 0 ? (
              <div className="empty-state">
                <div className="emoji">📋</div>
                <p>暂无历史日志</p>
                <p style={{ fontSize: 12, marginTop: 4 }}>启动 FRP 后日志会自动记录在这里</p>
              </div>
            ) : (
              <div className="session-list">
                {sessions.map((session) => (
                  <button
                    key={session.id}
                    className={`session-item ${selectedSessionId === session.id ? 'active' : ''}`}
                    onClick={() => handleSelectSession(session.id)}
                  >
                    <div className="session-item-top">
                      <span className="session-name">{session.profileName}</span>
                      <span className={`badge session-status status-${session.status}`}>
                        {statusLabel(session.status)}
                      </span>
                    </div>
                    <div className="session-item-meta">
                      <span>{formatDateTime(session.startedAt)}</span>
                      <span>· {formatDuration(session.startedAt, session.endedAt)}</span>
                      <span>· {session.lineCount} 行</span>
                    </div>
                    <div className="session-item-tags">
                      <span className={`badge badge-type badge-${session.profileType}`}>
                        {session.profileType}
                      </span>
                      {session.exitCode !== undefined && session.status === 'exited' && (
                        <span className="session-exit">退出码 {session.exitCode}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="section logs-main">
          <div className="section-header">
            <h2>
              {sessionDetail
                ? `${sessionDetail.profileName} · ${formatDateTime(sessionDetail.startedAt)}`
                : '日志详情'}
            </h2>
            {sessionDetail?.status === 'running' && (
              <span className="badge badge-running">实时更新中</span>
            )}
            {selectedSessionId && sessionDetail?.status !== 'running' && (
              <button
                className="btn-refresh btn-danger-text"
                onClick={() => handleDeleteSession(selectedSessionId)}
              >
                删除
              </button>
            )}
            {selectedSessionId && sessionDetail?.status === 'running' && (
              <span className="logs-running-hint">运行中不可删除</span>
            )}
          </div>
          <div className="section-body logs-main-body">
            {!sessionDetail ? (
              <div className="empty-state">
                <div className="emoji">📄</div>
                <p>选择左侧历史记录查看日志</p>
              </div>
            ) : (
              <>
                <div className="session-info-bar">
                  <span className={`badge session-status status-${sessionDetail.status}`}>
                    {statusLabel(sessionDetail.status)}
                  </span>
                  <span>启动: {formatDateTime(sessionDetail.startedAt)}</span>
                  {sessionDetail.endedAt && (
                    <span>结束: {formatDateTime(sessionDetail.endedAt)}</span>
                  )}
                  <span>
                    时长: {formatDuration(sessionDetail.startedAt, sessionDetail.endedAt)}
                  </span>
                  {sessionDetail.enabledProxies && sessionDetail.enabledProxies.length > 0 && (
                    <span>代理: {sessionDetail.enabledProxies.join(', ')}</span>
                  )}
                </div>
                <div className="log-viewer log-viewer-full">
                  {sessionDetail.entries.length === 0 ? (
                    <span className="log-empty">等待日志输出...</span>
                  ) : (
                    sessionDetail.entries.map((entry, i) => (
                      <div key={i} className={`log-line log-${entry.type}`}>
                        <span className="log-time">
                          {new Date(entry.timestamp).toLocaleTimeString('zh-CN')}
                        </span>
                        {entry.line}
                      </div>
                  ))
                )}
              </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
