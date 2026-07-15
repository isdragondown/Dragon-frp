import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { randomUUID } from 'crypto';
import type { FrpLogEntry, FrpType, LogSession, LogSessionMeta, LogSessionStatus } from '../types';

const INDEX_FILE = 'index.json';
const MAX_SESSIONS = 200;

function getLogsDir(): string {
  const dir = path.join(app.getPath('userData'), 'logs');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getIndexPath(): string {
  return path.join(getLogsDir(), INDEX_FILE);
}

function getSessionPath(sessionId: string): string {
  return path.join(getLogsDir(), `${sessionId}.json`);
}

function readIndex(): LogSessionMeta[] {
  const indexPath = getIndexPath();
  if (!fs.existsSync(indexPath)) return [];
  try {
    return JSON.parse(fs.readFileSync(indexPath, 'utf-8')) as LogSessionMeta[];
  } catch {
    return [];
  }
}

function writeIndex(sessions: LogSessionMeta[]): void {
  const trimmed = sessions
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    .slice(0, MAX_SESSIONS);

  const removed = sessions.filter((s) => !trimmed.some((t) => t.id === s.id));
  for (const session of removed) {
    const filePath = getSessionPath(session.id);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  fs.writeFileSync(getIndexPath(), JSON.stringify(trimmed, null, 2));
}

function readSessionFile(sessionId: string): LogSession | null {
  const filePath = getSessionPath(sessionId);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as LogSession;
  } catch {
    return null;
  }
}

function writeSessionFile(session: LogSession): void {
  fs.writeFileSync(getSessionPath(session.id), JSON.stringify(session, null, 2));
}

export function createLogSession(data: {
  profileId: string;
  profileName: string;
  profileType: FrpType;
  enabledProxies?: string[];
}): LogSession {
  const now = new Date().toISOString();
  const session: LogSession = {
    id: randomUUID(),
    profileId: data.profileId,
    profileName: data.profileName,
    profileType: data.profileType,
    startedAt: now,
    status: 'running',
    enabledProxies: data.enabledProxies,
    lineCount: 0,
    entries: [],
  };

  writeSessionFile(session);

  const index = readIndex();
  index.unshift({
    id: session.id,
    profileId: session.profileId,
    profileName: session.profileName,
    profileType: session.profileType,
    startedAt: session.startedAt,
    status: session.status,
    enabledProxies: session.enabledProxies,
    lineCount: 0,
  });
  writeIndex(index);

  return session;
}

export function appendLogEntry(sessionId: string, entry: FrpLogEntry): void {
  const session = readSessionFile(sessionId);
  if (!session) return;

  session.entries.push(entry);
  session.lineCount = session.entries.length;
  writeSessionFile(session);

  const index = readIndex();
  const meta = index.find((s) => s.id === sessionId);
  if (meta) {
    meta.lineCount = session.lineCount;
    writeIndex(index);
  }
}

export function endLogSession(
  sessionId: string,
  status: LogSessionStatus,
  exitCode?: number
): void {
  const session = readSessionFile(sessionId);
  if (!session) return;

  session.status = status;
  session.endedAt = new Date().toISOString();
  if (exitCode !== undefined) session.exitCode = exitCode;
  writeSessionFile(session);

  const index = readIndex();
  const meta = index.find((s) => s.id === sessionId);
  if (meta) {
    meta.status = status;
    meta.endedAt = session.endedAt;
    meta.exitCode = exitCode;
    meta.lineCount = session.lineCount;
    writeIndex(index);
  }
}

export function getLogSessions(profileId?: string): LogSessionMeta[] {
  const sessions = readIndex();
  if (!profileId) return sessions;
  return sessions.filter((s) => s.profileId === profileId);
}

export function getLogSession(sessionId: string): LogSession | null {
  return readSessionFile(sessionId);
}

export function getActiveSessionId(profileId: string): string | null {
  const sessions = readIndex();
  const active = sessions.find((s) => s.profileId === profileId && s.status === 'running');
  return active?.id || null;
}

export function deleteLogSession(sessionId: string): { success: boolean; error?: string } {
  const index = readIndex();
  const session = index.find((s) => s.id === sessionId);
  if (!session) return { success: false, error: '日志不存在' };
  if (session.status === 'running') {
    return { success: false, error: '运行中的日志无法删除，请先停止对应配置' };
  }

  const filtered = index.filter((s) => s.id !== sessionId);
  writeIndex(filtered);
  const filePath = getSessionPath(sessionId);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  return { success: true };
}

export function clearLogSessions(profileId?: string): { deleted: number; skipped: number } {
  const index = readIndex();
  const toDelete = (profileId ? index.filter((s) => s.profileId === profileId) : index).filter(
    (s) => s.status !== 'running'
  );
  const skipped = (profileId ? index.filter((s) => s.profileId === profileId) : index).filter(
    (s) => s.status === 'running'
  ).length;
  const deleteIds = new Set(toDelete.map((s) => s.id));
  const remaining = index.filter((s) => !deleteIds.has(s.id));

  for (const session of toDelete) {
    const filePath = getSessionPath(session.id);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  writeIndex(remaining);
  return { deleted: toDelete.length, skipped };
}

export function getCurrentSessionLogs(sessionId: string): FrpLogEntry[] {
  const session = readSessionFile(sessionId);
  return session?.entries || [];
}
