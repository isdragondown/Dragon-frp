import type { FrpType, ParsedProxy } from '../types';

const PROXY_SECTION_RE = /^\[\[proxies\]\]|\[\[proxy\]\]/i;
const VISITOR_SECTION_RE = /^\[\[visitors\]\]/i;

function parseTomlValue(raw: string): string {
  const value = raw.trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  if (value.startsWith('[')) {
    const items = value.match(/"([^"]*)"/g);
    if (items) return items.map((s) => s.slice(1, -1)).join(', ');
  }
  return value;
}

function parseKeyValue(line: string): { key: string; value: string } | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  const eq = trimmed.indexOf('=');
  if (eq === -1) return null;
  const key = trimmed.slice(0, eq).trim();
  const value = parseTomlValue(trimmed.slice(eq + 1));
  return { key, value };
}

function parseGlobalFields(header: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of header.split('\n')) {
    const kv = parseKeyValue(line);
    if (kv) fields[kv.key] = kv.value;
  }
  return fields;
}

function formatLocalAddress(fields: Record<string, string>): string {
  const ip = fields.localIP || fields.localIp || '127.0.0.1';
  const port = fields.localPort;
  if (port) return `${ip}:${port}`;
  if (fields.plugin) return `plugin:${fields.plugin}`;
  if (fields.role === 'visitor') return fields.serverName ? `visitor→${fields.serverName}` : 'visitor';
  if (fields.bindAddr && fields.bindPort) return `${fields.bindAddr}:${fields.bindPort}`;
  return '-';
}

function formatRemoteAddress(
  fields: Record<string, string>,
  type: string,
  global: Record<string, string>
): string {
  const protocol = type.toLowerCase();
  const serverAddr = global.serverAddr || global.serverIP || '0.0.0.0';
  const serverPort = global.serverPort || '';

  if (protocol === 'tcp' || protocol === 'udp') {
    if (fields.remotePort) return `${serverAddr}:${fields.remotePort}`;
  }

  if (protocol === 'http' || protocol === 'https') {
    const scheme = protocol;
    if (fields.customDomains) {
      const domains = fields.customDomains.split(',').map((d) => d.trim());
      return domains
        .map((domain) => {
          const port = fields.remotePort || (scheme === 'https' ? '443' : '80');
          const defaultPort = scheme === 'https' ? '443' : '80';
          if (port && port !== defaultPort) return `${scheme}://${domain}:${port}`;
          return `${scheme}://${domain}`;
        })
        .join(', ');
    }
    if (fields.subdomain) {
      const host = global.subdomainHost || serverAddr;
      const port = fields.remotePort;
      const base = `${scheme}://${fields.subdomain}.${host}`;
      if (port && port !== (scheme === 'https' ? '443' : '80')) return `${base}:${port}`;
      return base;
    }
    if (fields.locations) {
      return `${scheme}://${serverAddr}${fields.locations}`;
    }
  }

  if (protocol === 'stcp' || protocol === 'sudp') {
    if (fields.serverName) return `${protocol}://${fields.serverName}@${serverAddr}`;
    if (fields.secretKey) return `${protocol}://(密钥)@${serverAddr}`;
  }

  if (protocol === 'xtcp') {
    if (fields.serverName) return `xtcp://${fields.serverName}@${serverAddr}`;
  }

  if (fields.remotePort) return `${serverAddr}:${fields.remotePort}`;
  if (fields.customDomains) {
    const domains = fields.customDomains.split(',').map((d) => d.trim());
    return domains.map((d) => `http://${d}`).join(', ');
  }
  if (fields.subdomain) {
    const host = global.subdomainHost || serverAddr;
    return `http://${fields.subdomain}.${host}`;
  }
  if (fields.serverName) return `${serverAddr} → ${fields.serverName}`;
  if (fields.secretKey) return `${serverAddr} (密钥访问)`;
  if (fields.bindPort) return `${serverAddr}:${fields.bindPort}`;

  if (serverPort) return `${serverAddr}:${serverPort}`;
  return serverAddr || '-';
}

function buildProxyEntry(
  blockLines: string[],
  index: number,
  sectionType: 'proxy' | 'visitor',
  global: Record<string, string>
): ParsedProxy | null {
  const fields: Record<string, string> = {};
  for (const line of blockLines) {
    const kv = parseKeyValue(line);
    if (kv) fields[kv.key] = kv.value;
  }

  const name = fields.name || `${sectionType}-${index + 1}`;
  const type = fields.type || (sectionType === 'visitor' ? 'visitor' : 'unknown');
  const rawBlock = blockLines.join('\n');

  return {
    id: name,
    name,
    type,
    localAddress: formatLocalAddress(fields),
    remoteAddress: formatRemoteAddress(fields, type, global),
    rawBlock,
    index,
  };
}

function parseProxySections(config: string): { header: string; proxies: ParsedProxy[] } {
  const lines = config.split('\n');
  const headerLines: string[] = [];
  const proxies: ParsedProxy[] = [];

  let currentBlock: string[] = [];
  let inSection = false;
  let sectionType: 'proxy' | 'visitor' = 'proxy';
  let proxyIndex = 0;

  const flushBlock = () => {
    if (!inSection || currentBlock.length === 0) return;
    const entry = buildProxyEntry(currentBlock, proxyIndex, sectionType, globalFields);
    if (entry) proxies.push(entry);
    proxyIndex += 1;
    currentBlock = [];
    inSection = false;
  };

  const globalFields = parseGlobalFields(lines.join('\n'));

  for (const line of lines) {
    const trimmed = line.trim();

    if (PROXY_SECTION_RE.test(trimmed)) {
      flushBlock();
      inSection = true;
      sectionType = 'proxy';
      currentBlock = [line];
      continue;
    }

    if (VISITOR_SECTION_RE.test(trimmed)) {
      flushBlock();
      inSection = true;
      sectionType = 'visitor';
      currentBlock = [line];
      continue;
    }

    if (inSection) {
      if (trimmed.startsWith('[[')) {
        flushBlock();
        if (PROXY_SECTION_RE.test(trimmed)) {
          sectionType = 'proxy';
          currentBlock = [line];
          inSection = true;
        } else if (VISITOR_SECTION_RE.test(trimmed)) {
          sectionType = 'visitor';
          currentBlock = [line];
          inSection = true;
        } else {
          headerLines.push(line);
        }
      } else {
        currentBlock.push(line);
      }
    } else {
      headerLines.push(line);
    }
  }

  flushBlock();

  return { header: headerLines.join('\n'), proxies };
}

function parseFrpsListeners(config: string): ParsedProxy[] {
  const listeners: ParsedProxy[] = [];
  const portDefs: Array<{ key: string; label: string; protocol: string }> = [
    { key: 'bindPort', label: '主服务端口', protocol: 'tcp' },
    { key: 'bindUdpPort', label: 'UDP 端口', protocol: 'udp' },
    { key: 'kcpBindPort', label: 'KCP 端口', protocol: 'kcp' },
    { key: 'quicBindPort', label: 'QUIC 端口', protocol: 'quic' },
    { key: 'vhostHTTPPort', label: 'HTTP 虚拟主机', protocol: 'http' },
    { key: 'vhostHTTPSPort', label: 'HTTPS 虚拟主机', protocol: 'https' },
  ];

  const fields: Record<string, string> = {};
  for (const line of config.split('\n')) {
    const kv = parseKeyValue(line);
    if (kv) fields[kv.key] = kv.value;
    const nested = line.match(/^(webServer)\.(\w+)\s*=\s*(.+)$/);
    if (nested) {
      fields[`${nested[1]}.${nested[2]}`] = parseTomlValue(nested[3]);
    }
  }

  for (const def of portDefs) {
    if (fields[def.key]) {
      const addr = fields.bindAddr || '0.0.0.0';
      const port = fields[def.key];
      const scheme = def.protocol === 'https' ? 'https' : def.protocol === 'http' ? 'http' : def.protocol;
      const remote =
        scheme === 'tcp' || scheme === 'udp' || scheme === 'kcp' || scheme === 'quic'
          ? `${addr}:${port}`
          : `${scheme}://${addr}:${port}`;
      listeners.push({
        id: def.key,
        name: def.label,
        type: def.protocol,
        localAddress: `${addr}:${port}`,
        remoteAddress: remote,
        rawBlock: '',
        index: listeners.length,
      });
    }
  }

  if (fields['webServer.port']) {
    const addr = fields['webServer.addr'] || '0.0.0.0';
    const port = fields['webServer.port'];
    listeners.push({
      id: 'webServer.port',
      name: 'Dashboard 面板',
      type: 'http',
      localAddress: `${addr}:${port}`,
      remoteAddress: `http://${addr}:${port}`,
      rawBlock: '',
      index: listeners.length,
    });
  }

  if (listeners.length === 0 && fields.bindPort) {
    const addr = fields.bindAddr || '0.0.0.0';
    listeners.push({
      id: 'bindPort',
      name: '主服务',
      type: 'tcp',
      localAddress: `${addr}:${fields.bindPort}`,
      remoteAddress: `${addr}:${fields.bindPort}`,
      rawBlock: '',
      index: 0,
    });
  }

  return listeners;
}

export function parseFrpConfig(config: string, type: FrpType): { header: string; proxies: ParsedProxy[] } {
  if (type === 'frps') {
    return { header: config, proxies: parseFrpsListeners(config) };
  }
  return parseProxySections(config);
}

export function buildFilteredConfig(
  header: string,
  proxies: ParsedProxy[],
  enabledIds: string[]
): string {
  const enabled = new Set(enabledIds);
  const selected = proxies.filter((p) => enabled.has(p.id) && p.rawBlock);

  if (selected.length === 0) {
    return header.trimEnd() + '\n';
  }

  return `${header.trimEnd()}\n\n${selected.map((p) => p.rawBlock.trimEnd()).join('\n\n')}\n`;
}

export function syncEnabledProxies(
  proxies: ParsedProxy[],
  currentEnabled?: string[]
): string[] {
  if (!currentEnabled || currentEnabled.length === 0) {
    return proxies.map((p) => p.id);
  }
  const validIds = new Set(proxies.map((p) => p.id));
  const kept = currentEnabled.filter((id) => validIds.has(id));
  const keptSet = new Set(kept);
  for (const proxy of proxies) {
    if (!keptSet.has(proxy.id)) {
      kept.push(proxy.id);
    }
  }
  return kept;
}
