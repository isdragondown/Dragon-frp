import type { ParsedProxy, FrpType } from '../types';

interface ProxyListProps {
  proxies: ParsedProxy[];
  enabledIds: string[];
  type: FrpType;
  running: boolean;
  preview?: boolean;
  onToggle: (proxyId: string, enabled: boolean) => void;
  onToggleAll: (enabled: boolean) => void;
}

export default function ProxyList({
  proxies,
  enabledIds,
  type,
  running,
  preview = false,
  onToggle,
  onToggleAll,
}: ProxyListProps) {
  if (proxies.length === 0) {
    return (
      <div className="proxy-empty">
        {type === 'frpc' ? '未解析到 [[proxies]] 代理配置' : '未解析到监听端口'}
      </div>
    );
  }

  const enabledSet = new Set(enabledIds);
  const allEnabled = proxies.every((p) => enabledSet.has(p.id));
  const noneEnabled = proxies.every((p) => !enabledSet.has(p.id));
  const selectable = type === 'frpc' && !running && !preview;
  const gridCols = selectable
    ? '44px minmax(80px, 1fr) 72px minmax(120px, 1.2fr) minmax(160px, 1.5fr)'
    : 'minmax(80px, 1fr) 72px minmax(120px, 1.2fr) minmax(160px, 1.5fr)';

  return (
    <div className="proxy-list-wrap">
      {type === 'frpc' && (
        <div className="proxy-list-toolbar">
          <span className="proxy-count">
            已选 {enabledIds.length} / {proxies.length} 个代理
          </span>
          {selectable && (
            <div className="proxy-list-actions">
              <button
                type="button"
                className="btn-link"
                onClick={() => onToggleAll(true)}
                disabled={allEnabled}
              >
                全选
              </button>
              <button
                type="button"
                className="btn-link"
                onClick={() => onToggleAll(false)}
                disabled={noneEnabled}
              >
                全不选
              </button>
            </div>
          )}
        </div>
      )}

      {type === 'frps' && (
        <p className="proxy-hint">frps 服务端将启动全部监听端口</p>
      )}

      <div className="proxy-table">
        <div className="proxy-table-header" style={{ gridTemplateColumns: gridCols }}>
          {selectable && <span className="col-check">启用</span>}
          <span className="col-name">名称</span>
          <span className="col-type">协议</span>
          <span className="col-local">本地地址</span>
          <span className="col-remote">远程地址</span>
        </div>

        {proxies.map((proxy) => {
          const enabled = enabledSet.has(proxy.id);
          return (
            <div
              key={proxy.id}
              className={`proxy-table-row ${enabled ? 'enabled' : 'disabled'} ${running && enabled ? 'running' : ''}`}
              style={{ gridTemplateColumns: gridCols }}
            >
              {selectable && (
                <span className="col-check">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => onToggle(proxy.id, e.target.checked)}
                  />
                </span>
              )}
              <span className="col-name" title={proxy.name}>
                {proxy.name}
              </span>
              <span className="col-type">
                <span className={`protocol-tag protocol-${proxy.type}`}>{proxy.type}</span>
              </span>
              <span className="col-local" title={proxy.localAddress}>
                {proxy.localAddress}
              </span>
              <span className="col-remote" title={proxy.remoteAddress}>
                {proxy.remoteAddress}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
