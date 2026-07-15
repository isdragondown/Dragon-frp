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
export type NavPage = 'home' | 'download' | 'logs' | 'about';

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

export interface ElectronAPI {
  getReleases: () => Promise<FrpRelease[]>;
  getInstalledVersions: () => Promise<InstalledVersion[]>;
  downloadFrp: (version: string, arch: string) => Promise<{ success: boolean; error?: string }>;
  deleteVersion: (version: string, arch: string) => Promise<{ success: boolean }>;
  getSystemArch: () => Promise<string>;
  getPlatform: () => Promise<string>;
  onDownloadProgress: (callback: (progress: DownloadProgress) => void) => () => void;

  getProfiles: () => Promise<FrpProfile[]>;
  createProfile: (data: ProfileInput) => Promise<FrpProfile>;
  updateProfile: (id: string, data: Partial<ProfileInput>) => Promise<FrpProfile | null>;
  deleteProfile: (id: string) => Promise<boolean>;
  getExampleConfig: (type: FrpType) => Promise<string>;
  parseConfig: (config: string, type: FrpType) => Promise<{ header: string; proxies: ParsedProxy[] }>;
  startFrp: (profileId: string, enabledProxyIds?: string[]) => Promise<{ success: boolean; error?: string; sessionId?: string }>;
  stopFrp: (profileId: string) => Promise<{ success: boolean; error?: string }>;
  getRunningStatuses: () => Promise<RunningStatus[]>;
  getProfileLogs: (profileId: string) => Promise<FrpLogEntry[]>;
  getLogSessions: (profileId?: string) => Promise<LogSessionMeta[]>;
  getLogSession: (sessionId: string) => Promise<LogSession | null>;
  deleteLogSession: (sessionId: string) => Promise<{ success: boolean; error?: string }>;
  clearLogSessions: (profileId?: string) => Promise<{ deleted: number; skipped: number }>;
  openExternal: (url: string) => Promise<void>;
  onFrpLog: (callback: (entry: FrpLogEntry) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
