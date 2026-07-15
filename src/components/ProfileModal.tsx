import { useState, useEffect } from 'react';
import type { FrpProfile, InstalledVersion, FrpType, ParsedProxy } from '../types';
import ProxyList from './ProxyList';

interface ProfileModalProps {
  profile: FrpProfile | null;
  installed: InstalledVersion[];
  onSave: (data: {
    name: string;
    type: FrpType;
    version: string;
    arch: string;
    config: string;
  }) => void;
  onClose: () => void;
}

export default function ProfileModal({ profile, installed, onSave, onClose }: ProfileModalProps) {
  const [name, setName] = useState(profile?.name || '');
  const [type, setType] = useState<FrpType>(profile?.type || 'frpc');
  const [version, setVersion] = useState(profile?.version || '');
  const [arch, setArch] = useState(profile?.arch || 'arm64');
  const [config, setConfig] = useState(profile?.config || '');
  const [parsedProxies, setParsedProxies] = useState<ParsedProxy[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (config.trim()) {
        window.electronAPI.parseConfig(config, type).then((result) => {
          setParsedProxies(result.proxies);
        });
      } else {
        setParsedProxies([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [config, type]);

  useEffect(() => {
    window.electronAPI.getSystemArch().then((a) => {
      if (!profile) setArch(a);
    });
  }, [profile]);

  useEffect(() => {
    if (!profile && installed.length > 0 && !version) {
      setVersion(installed[0].version);
      setArch(installed[0].arch);
    }
  }, [installed, profile, version]);

  useEffect(() => {
    if (!profile && !config) {
      window.electronAPI.getExampleConfig(type).then(setConfig);
    }
  }, [type, profile, config]);

  const handleTypeChange = async (newType: FrpType) => {
    setType(newType);
    if (!profile) {
      const example = await window.electronAPI.getExampleConfig(newType);
      setConfig(example);
    }
  };

  const handleUseExample = async () => {
    const example = await window.electronAPI.getExampleConfig(type);
    setConfig(example);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return alert('请输入配置名称');
    if (!version) return alert('请选择 FRP 版本');
    if (!config.trim()) return alert('请输入配置文件内容');
    onSave({ name: name.trim(), type, version, arch, config });
  };

  const versionOptions = installed.map((v) => ({
    value: `${v.version}|${v.arch}`,
    label: `v${v.version} (${v.arch === 'arm64' ? 'Apple Silicon' : 'Intel'})`,
    version: v.version,
    arch: v.arch,
  }));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{profile ? '编辑配置' : '新建配置'}</h2>
          <button className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>配置名称</label>
              <input
                type="text"
                className="form-input"
                placeholder="例如：本地 Web 服务"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>类型</label>
              <div className="type-selector">
                <button
                  type="button"
                  className={`type-btn ${type === 'frpc' ? 'active' : ''}`}
                  onClick={() => handleTypeChange('frpc')}
                >
                  frpc 客户端
                </button>
                <button
                  type="button"
                  className={`type-btn ${type === 'frps' ? 'active' : ''}`}
                  onClick={() => handleTypeChange('frps')}
                >
                  frps 服务端
                </button>
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>FRP 版本</label>
              {versionOptions.length === 0 ? (
                <p className="form-hint warning">请先在「版本下载」中安装 FRP</p>
              ) : (
                <select
                  value={`${version}|${arch}`}
                  onChange={(e) => {
                    const [v, a] = e.target.value.split('|');
                    setVersion(v);
                    setArch(a);
                  }}
                >
                  {versionOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="form-group">
            <div className="config-label-row">
              <label>配置文件 (TOML)</label>
              <button type="button" className="btn-ghost-sm" onClick={handleUseExample}>
                使用示例代码
              </button>
            </div>
            <textarea
              className="config-editor"
              value={config}
              onChange={(e) => setConfig(e.target.value)}
              spellCheck={false}
              rows={12}
            />
          </div>

          {parsedProxies.length > 0 && (
            <div className="form-group">
              <label>解析预览</label>
              <ProxyList
                proxies={parsedProxies}
                enabledIds={parsedProxies.map((p) => p.id)}
                type={type}
                running={false}
                preview
                onToggle={() => {}}
                onToggleAll={() => {}}
              />
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              取消
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={versionOptions.length === 0}
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
