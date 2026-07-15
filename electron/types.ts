export interface FrpRelease {
  tag: string;
  version: string;
  publishedAt: string;
  assets: FrpAsset[];
}

export interface FrpAsset {
  name: string;
  downloadUrl: string;
  size: number;
}

export interface InstalledVersion {
  version: string;
  arch: string;
  path: string;
  installedAt: string;
}

export interface DownloadProgress {
  version: string;
  percent: number;
  downloaded: number;
  total: number;
  status: 'downloading' | 'extracting' | 'done' | 'error';
  message?: string;
}

export type FrpType = 'frpc' | 'frps';

export interface ParsedProxy {
  id: string;
  name: string;
  type: string;
  localAddress: string;
  remoteAddress: string;
  rawBlock: string;
  index: number;
}

export interface FrpProfile {
  id: string;
  name: string;
  type: FrpType;
  version: string;
  arch: string;
  config: string;
  enabledProxies?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RunningStatus {
  profileId: string;
  sessionId: string;
  running: boolean;
  startedAt: string;
  pid?: number;
  enabledProxies?: string[];
}

export type LogSessionStatus = 'running' | 'stopped' | 'exited' | 'error';

export interface LogSessionMeta {
  id: string;
  profileId: string;
  profileName: string;
  profileType: FrpType;
  startedAt: string;
  endedAt?: string;
  status: LogSessionStatus;
  exitCode?: number;
  enabledProxies?: string[];
  lineCount: number;
}

export interface LogSession extends LogSessionMeta {
  entries: FrpLogEntry[];
}

export interface FrpLogEntry {
  profileId: string;
  sessionId: string;
  type: 'stdout' | 'stderr';
  line: string;
  timestamp: string;
}

export type ProfileInput = Omit<FrpProfile, 'id' | 'createdAt' | 'updatedAt'>;
