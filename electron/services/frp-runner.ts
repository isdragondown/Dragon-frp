import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import path from 'path';
import type { FrpProfile, RunningStatus, FrpLogEntry } from '../types';
import { getFrpBinaryPath } from './frp-manager';
import { saveProfileConfig, saveRuntimeConfig } from './profile-manager';
import { parseFrpConfig, buildFilteredConfig } from './config-parser';
import {
  createLogSession,
  appendLogEntry,
  endLogSession,
  getCurrentSessionLogs,
  getActiveSessionId,
} from './log-history';

interface RunningProcess {
  profileId: string;
  sessionId: string;
  process: ChildProcess;
  startedAt: string;
  enabledProxies: string[];
}

const runningProcesses = new Map<string, RunningProcess>();

type LogCallback = (entry: FrpLogEntry) => void;
let logCallback: LogCallback | null = null;

export function setLogCallback(cb: LogCallback | null): void {
  logCallback = cb;
}

function appendLog(sessionId: string, profileId: string, type: 'stdout' | 'stderr', line: string): void {
  const entry: FrpLogEntry = {
    profileId,
    sessionId,
    type,
    line,
    timestamp: new Date().toISOString(),
  };

  appendLogEntry(sessionId, entry);
  logCallback?.(entry);
}

export function getRunningStatuses(): RunningStatus[] {
  return Array.from(runningProcesses.values()).map((r) => ({
    profileId: r.profileId,
    sessionId: r.sessionId,
    running: true,
    startedAt: r.startedAt,
    pid: r.process.pid,
    enabledProxies: r.enabledProxies,
  }));
}

export function isProfileRunning(profileId: string): boolean {
  return runningProcesses.has(profileId);
}

export function getProfileLogs(profileId: string): FrpLogEntry[] {
  const sessionId = getActiveSessionId(profileId);
  if (!sessionId) return [];
  return getCurrentSessionLogs(sessionId);
}

export async function startFrp(
  profile: FrpProfile,
  enabledProxyIds?: string[]
): Promise<{ success: boolean; error?: string; sessionId?: string }> {
  if (runningProcesses.has(profile.id)) {
    return { success: false, error: '该配置已在运行中' };
  }

  const binaryPath = getFrpBinaryPath(profile.version, profile.arch, profile.type);
  if (!fs.existsSync(binaryPath)) {
    return {
      success: false,
      error: `未找到 FRP v${profile.version} (${profile.arch})，请先在「版本下载」中安装`,
    };
  }

  const { header, proxies } = parseFrpConfig(profile.config, profile.type);
  const enabledIds =
    enabledProxyIds && enabledProxyIds.length > 0
      ? enabledProxyIds
      : profile.enabledProxies || proxies.map((p) => p.id);

  let configPath: string;

  if (profile.type === 'frpc') {
    if (proxies.length === 0) {
      return { success: false, error: '配置文件中未找到 [[proxies]] 代理项' };
    }
    if (enabledIds.length === 0) {
      return { success: false, error: '请至少选择一个代理端口' };
    }
    const filtered = buildFilteredConfig(header, proxies, enabledIds);
    configPath = saveRuntimeConfig(profile, filtered);
  } else {
    configPath = saveProfileConfig(profile);
  }

  if (process.platform !== 'win32') {
    try {
      fs.chmodSync(binaryPath, 0o755);
    } catch {
      /* ignore chmod errors */
    }
  }

  const session = createLogSession({
    profileId: profile.id,
    profileName: profile.name,
    profileType: profile.type,
    enabledProxies: enabledIds,
  });

  if (profile.type === 'frpc') {
    appendLog(
      session.id,
      profile.id,
      'stdout',
      `[启动] 已启用 ${enabledIds.length}/${proxies.length} 个代理: ${enabledIds.join(', ')}`
    );
  } else {
    appendLog(session.id, profile.id, 'stdout', '[启动] frps 服务端（全部监听端口）');
  }

  const child = spawn(binaryPath, ['-c', configPath], {
    cwd: path.dirname(configPath),
  });

  const startedAt = new Date().toISOString();
  runningProcesses.set(profile.id, {
    profileId: profile.id,
    sessionId: session.id,
    process: child,
    startedAt,
    enabledProxies: enabledIds,
  });

  child.stdout?.on('data', (data: Buffer) => {
    const lines = data.toString().split('\n').filter((l) => l.trim());
    for (const line of lines) {
      appendLog(session.id, profile.id, 'stdout', line);
    }
  });

  child.stderr?.on('data', (data: Buffer) => {
    const lines = data.toString().split('\n').filter((l) => l.trim());
    for (const line of lines) {
      appendLog(session.id, profile.id, 'stderr', line);
    }
  });

  child.on('close', (code) => {
    runningProcesses.delete(profile.id);
    appendLog(session.id, profile.id, 'stdout', `[进程已退出，退出码: ${code ?? 'unknown'}]`);
    endLogSession(session.id, 'exited', code ?? undefined);
    logCallback?.({
      profileId: profile.id,
      sessionId: session.id,
      type: 'stdout',
      line: `__PROCESS_EXIT__:${code}`,
      timestamp: new Date().toISOString(),
    });
  });

  child.on('error', (err) => {
    runningProcesses.delete(profile.id);
    appendLog(session.id, profile.id, 'stderr', `[启动失败] ${err.message}`);
    endLogSession(session.id, 'error');
  });

  return { success: true, sessionId: session.id };
}

export function stopFrp(profileId: string): { success: boolean; error?: string } {
  const running = runningProcesses.get(profileId);
  if (!running) {
    return { success: false, error: '该配置未在运行' };
  }

  running.process.kill('SIGTERM');
  runningProcesses.delete(profileId);
  appendLog(running.sessionId, profileId, 'stdout', '[已手动停止]');
  endLogSession(running.sessionId, 'stopped');
  return { success: true };
}

export function stopAllFrp(): void {
  for (const [profileId] of runningProcesses) {
    stopFrp(profileId);
  }
}
