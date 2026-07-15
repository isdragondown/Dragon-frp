import { contextBridge, ipcRenderer } from 'electron';
import type { DownloadProgress, FrpLogEntry, ProfileInput, FrpType } from './types';

contextBridge.exposeInMainWorld('electronAPI', {
  getReleases: () => ipcRenderer.invoke('get-releases'),
  getInstalledVersions: () => ipcRenderer.invoke('get-installed-versions'),
  downloadFrp: (version: string, arch: string) =>
    ipcRenderer.invoke('download-frp', version, arch),
  deleteVersion: (version: string, arch: string) =>
    ipcRenderer.invoke('delete-version', version, arch),
  getSystemArch: () => ipcRenderer.invoke('get-system-arch'),
  getPlatform: () => ipcRenderer.invoke('get-platform'),

  getProfiles: () => ipcRenderer.invoke('get-profiles'),
  createProfile: (data: ProfileInput) => ipcRenderer.invoke('create-profile', data),
  updateProfile: (id: string, data: Partial<ProfileInput>) =>
    ipcRenderer.invoke('update-profile', id, data),
  deleteProfile: (id: string) => ipcRenderer.invoke('delete-profile', id),
  getExampleConfig: (type: 'frpc' | 'frps') => ipcRenderer.invoke('get-example-config', type),
  parseConfig: (config: string, type: FrpType) =>
    ipcRenderer.invoke('parse-config', config, type),
  startFrp: (profileId: string, enabledProxyIds?: string[]) =>
    ipcRenderer.invoke('start-frp', profileId, enabledProxyIds),
  stopFrp: (profileId: string) => ipcRenderer.invoke('stop-frp', profileId),
  getRunningStatuses: () => ipcRenderer.invoke('get-running-statuses'),
  getProfileLogs: (profileId: string) => ipcRenderer.invoke('get-profile-logs', profileId),
  getLogSessions: (profileId?: string) => ipcRenderer.invoke('get-log-sessions', profileId),
  getLogSession: (sessionId: string) => ipcRenderer.invoke('get-log-session', sessionId),
  deleteLogSession: (sessionId: string) => ipcRenderer.invoke('delete-log-session', sessionId),
  clearLogSessions: (profileId?: string) => ipcRenderer.invoke('clear-log-sessions', profileId),
  openExternal: (url: string) => ipcRenderer.invoke('open-external', url),

  onDownloadProgress: (callback: (progress: DownloadProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: DownloadProgress) => {
      callback(progress);
    };
    ipcRenderer.on('download-progress', handler);
    return () => ipcRenderer.removeListener('download-progress', handler);
  },

  onFrpLog: (callback: (entry: FrpLogEntry) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, entry: FrpLogEntry) => {
      callback(entry);
    };
    ipcRenderer.on('frp-log', handler);
    return () => ipcRenderer.removeListener('frp-log', handler);
  },
});
