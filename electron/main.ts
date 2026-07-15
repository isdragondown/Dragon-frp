import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'path';
import { fetchReleases } from './services/github';
import {
  downloadAndExtract,
  getInstalledVersions,
  deleteInstalledVersion,
  getDataDir,
} from './services/frp-manager';
import {
  getProfiles,
  createProfile,
  updateProfile,
  deleteProfile,
} from './services/profile-manager';
import {
  startFrp,
  stopFrp,
  stopAllFrp,
  getRunningStatuses,
  getProfileLogs,
  setLogCallback,
} from './services/frp-runner';
import {
  getLogSessions,
  getLogSession,
  deleteLogSession,
  clearLogSessions,
} from './services/log-history';
import { getExampleConfig } from './services/examples';
import { parseFrpConfig } from './services/config-parser';
import { getSystemArch } from './services/platform';
import type { FrpType, ProfileInput } from './types';

let mainWindow: BrowserWindow | null = null;

const isDev = !app.isPackaged;

function createWindow() {
  const isMac = process.platform === 'darwin';

  mainWindow = new BrowserWindow({
    width: 1000,
    height: 720,
    minWidth: 800,
    minHeight: 600,
    title: '龙龙frp',
    ...(isMac
      ? {
          titleBarStyle: 'hiddenInset' as const,
          trafficLightPosition: { x: 16, y: 16 },
        }
      : {
          autoHideMenuBar: true,
        }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpc() {
  ipcMain.handle('get-releases', async () => fetchReleases());
  ipcMain.handle('get-installed-versions', async () => getInstalledVersions());
  ipcMain.handle('get-system-arch', () => getSystemArch());
  ipcMain.handle('get-platform', () => process.platform);
  ipcMain.handle('get-data-dir', () => getDataDir());

  ipcMain.handle('download-frp', async (_event, version: string, arch: string) => {
    try {
      await downloadAndExtract(version, arch, (progress) => {
        mainWindow?.webContents.send('download-progress', progress);
      });
      return { success: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : '下载失败';
      return { success: false, error: message };
    }
  });

  ipcMain.handle('delete-version', async (_event, version: string, arch: string) => {
    try {
      await deleteInstalledVersion(version, arch);
      return { success: true };
    } catch {
      return { success: false };
    }
  });

  ipcMain.handle('get-profiles', () => getProfiles());
  ipcMain.handle('create-profile', (_event, data: ProfileInput) => createProfile(data));
  ipcMain.handle('update-profile', (_event, id: string, data: Partial<ProfileInput>) =>
    updateProfile(id, data)
  );
  ipcMain.handle('delete-profile', (_event, id: string) => {
    stopFrp(id);
    clearLogSessions(id);
    return deleteProfile(id);
  });

  ipcMain.handle('get-example-config', (_event, type: 'frpc' | 'frps') => getExampleConfig(type));

  ipcMain.handle('parse-config', (_event, config: string, type: FrpType) =>
    parseFrpConfig(config, type)
  );

  ipcMain.handle('start-frp', async (_event, profileId: string, enabledProxyIds?: string[]) => {
    const profile = getProfiles().find((p) => p.id === profileId);
    if (!profile) return { success: false, error: '配置不存在' };
    return startFrp(profile, enabledProxyIds);
  });

  ipcMain.handle('stop-frp', (_event, profileId: string) => stopFrp(profileId));
  ipcMain.handle('get-running-statuses', () => getRunningStatuses());
  ipcMain.handle('get-profile-logs', (_event, profileId: string) => getProfileLogs(profileId));

  ipcMain.handle('get-log-sessions', (_event, profileId?: string) => getLogSessions(profileId));
  ipcMain.handle('get-log-session', (_event, sessionId: string) => getLogSession(sessionId));
  ipcMain.handle('delete-log-session', (_event, sessionId: string) => deleteLogSession(sessionId));
  ipcMain.handle('clear-log-sessions', (_event, profileId?: string) => clearLogSessions(profileId));
  ipcMain.handle('open-external', (_event, url: string) => shell.openExternal(url));
}

app.whenReady().then(() => {
  setLogCallback((entry) => {
    mainWindow?.webContents.send('frp-log', entry);
  });

  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  stopAllFrp();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopAllFrp();
});
