import { useState, useEffect, useCallback, useMemo } from 'react';
import type { FrpProfile, InstalledVersion, RunningStatus, FrpType, ParsedProxy } from '../types';
import ProfileModal from '../components/ProfileModal';
import ProxyList from '../components/ProxyList';

interface HomePageProps {
  onGoDownload: () => void;
}

interface ProfileProxyState {
  proxies: ParsedProxy[];
  enabledIds: string[];
}

export default function HomePage({ onGoDownload }: HomePageProps) {
  const [profiles, setProfiles] = useState<FrpProfile[]>([]);
  const [installed, setInstalled] = useState<InstalledVersion[]>([]);
  const [runningMap, setRunningMap] = useState<Record<string, RunningStatus>>({});
  const [proxyState, setProxyState] = useState<Record<string, ProfileProxyState>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<FrpProfile | null>(null);
  const [error, setError] = useState('');

  const loadProxyState = useCallback(async (profileList: FrpProfile[]) => {
    const entries = await Promise.all(
      profileList.map(async (profile) => {
        const { proxies } = await window.electronAPI.parseConfig(profile.config, profile.type);
        const enabledIds =
          profile.enabledProxies && profile.enabledProxies.length > 0
            ? profile.enabledProxies.filter((id) => proxies.some((p) => p.id === id))
            : proxies.map((p) => p.id);
        return [profile.id, { proxies, enabledIds }] as const;
      })
    );
    setProxyState(Object.fromEntries(entries));
  }, []);

  const loadData = useCallback(async () => {
    const [profileList, installedList, runningList] = await Promise.all([
      window.electronAPI.getProfiles(),
      window.electronAPI.getInstalledVersions(),
      window.electronAPI.getRunningStatuses(),
    ]);
    setProfiles(profileList);
    setInstalled(installedList);
    const map: Record<string, RunningStatus> = {};
    for (const r of runningList) {
      map[r.profileId] = r;
    }
    setRunningMap(map);
    await loadProxyState(profileList);
  }, [loadProxyState]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const unsubscribe = window.electronAPI.onFrpLog((entry) => {
      if (entry.line.startsWith('__PROCESS_EXIT__')) {
        setRunningMap((prev) => {
          const next = { ...prev };
          delete next[entry.profileId];
          return next;
        });
      }
    });
    return unsubscribe;
  }, []);

  const persistEnabledProxies = async (profileId: string, enabledIds: string[]) => {
    await window.electronAPI.updateProfile(profileId, { enabledProxies: enabledIds });
    setProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, enabledProxies: enabledIds } : p))
    );
  };

  const handleToggleProxy = async (profileId: string, proxyId: string, enabled: boolean) => {
    const state = proxyState[profileId];
    if (!state) return;

    const nextIds = enabled
      ? [...new Set([...state.enabledIds, proxyId])]
      : state.enabledIds.filter((id) => id !== proxyId);

    setProxyState((prev) => ({
      ...prev,
      [profileId]: { ...state, enabledIds: nextIds },
    }));
    await persistEnabledProxies(profileId, nextIds);
  };

  const handleToggleAll = async (profileId: string, enabled: boolean) => {
    const state = proxyState[profileId];
    if (!state) return;

    const nextIds = enabled ? state.proxies.map((p) => p.id) : [];
    setProxyState((prev) => ({
      ...prev,
      [profileId]: { ...state, enabledIds: nextIds },
    }));
    await persistEnabledProxies(profileId, nextIds);
  };

  const handleCreate = () => {
    setEditingProfile(null);
    setModalOpen(true);
  };

  const handleEdit = (profile: FrpProfile) => {
    setEditingProfile(profile);
    setModalOpen(true);
  };

  const handleSave = async (data: {
    name: string;
    type: FrpType;
    version: string;
    arch: string;
    config: string;
  }) => {
    if (editingProfile) {
      await window.electronAPI.updateProfile(editingProfile.id, data);
    } else {
      await window.electronAPI.createProfile(data);
    }
    setModalOpen(false);
    setEditingProfile(null);
    await loadData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个配置吗？')) return;
    await window.electronAPI.deleteProfile(id);
    await loadData();
  };

  const handleStart = async (profile: FrpProfile) => {
    setError('');
    const state = proxyState[profile.id];
    const enabledIds = state?.enabledIds || [];

    if (profile.type === 'frpc' && enabledIds.length === 0) {
      setError('请至少选择一个代理端口后再启动');
      return;
    }

    const result = await window.electronAPI.startFrp(
      profile.id,
      profile.type === 'frpc' ? enabledIds : undefined
    );
    if (result.success) {
      setRunningMap((prev) => ({
        ...prev,
        [profile.id]: {
          profileId: profile.id,
          sessionId: result.sessionId || '',
          running: true,
          startedAt: new Date().toISOString(),
          enabledProxies: enabledIds,
        },
      }));
    } else {
      setError(result.error || '启动失败');
    }
  };

  const handleStop = async (id: string) => {
    await window.electronAPI.stopFrp(id);
    setRunningMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const isRunning = (id: string) => !!runningMap[id];

  const profileCards = useMemo(
    () =>
      profiles.map((profile) => ({
        profile,
        state: proxyState[profile.id] || { proxies: [], enabledIds: [] },
        running: isRunning(profile.id),
      })),
    [profiles, proxyState, runningMap]
  );

  return (
    <>
      {error && <div className="error-banner">{error}</div>}

      <section className="section">
        <div className="section-header">
          <h2>FRP 配置</h2>
          <button className="btn btn-primary" onClick={handleCreate}>
            + 新建配置
          </button>
        </div>
        <div className="section-body">
          {profiles.length === 0 ? (
            <div className="empty-state">
              <div className="emoji">🚀</div>
              <p>还没有任何配置</p>
              <p style={{ fontSize: 12, marginTop: 4 }}>
                点击「新建配置」创建 frpc 或 frps 配置
              </p>
              {installed.length === 0 && (
                <button className="btn btn-secondary" style={{ marginTop: 16 }} onClick={onGoDownload}>
                  先去下载 FRP 版本
                </button>
              )}
            </div>
          ) : (
            <div className="profile-list">
              {profileCards.map(({ profile, state, running }) => (
                <div key={profile.id} className={`profile-card ${running ? 'running' : ''}`}>
                  <div className="profile-card-header">
                    <div className="profile-card-title">
                      <span className="profile-name">{profile.name}</span>
                      <span className={`badge badge-type badge-${profile.type}`}>
                        {profile.type}
                      </span>
                      {running && <span className="badge badge-running">运行中</span>}
                    </div>
                    <span className="profile-version">
                      v{profile.version} · {profile.arch === 'arm64' ? 'Apple Silicon' : 'Intel'}
                    </span>
                  </div>

                  <ProxyList
                    proxies={state.proxies}
                    enabledIds={state.enabledIds}
                    type={profile.type}
                    running={running}
                    onToggle={(proxyId, enabled) => handleToggleProxy(profile.id, proxyId, enabled)}
                    onToggleAll={(enabled) => handleToggleAll(profile.id, enabled)}
                  />

                  <div className="profile-card-actions">
                    {running ? (
                      <button className="btn btn-stop" onClick={() => handleStop(profile.id)}>
                        停止
                      </button>
                    ) : (
                      <button
                        className="btn btn-start"
                        onClick={() => handleStart(profile)}
                        disabled={profile.type === 'frpc' && state.enabledIds.length === 0}
                      >
                        启动
                        {profile.type === 'frpc' && state.enabledIds.length > 0
                          ? ` (${state.enabledIds.length})`
                          : ''}
                      </button>
                    )}
                    <button className="btn btn-ghost" onClick={() => handleEdit(profile)}>
                      编辑
                    </button>
                    <button
                      className="btn btn-danger"
                      onClick={() => handleDelete(profile.id)}
                      disabled={running}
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

      {modalOpen && (
        <ProfileModal
          profile={editingProfile}
          installed={installed}
          onSave={handleSave}
          onClose={() => {
            setModalOpen(false);
            setEditingProfile(null);
          }}
        />
      )}
    </>
  );
}
