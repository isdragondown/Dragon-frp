import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { app } from 'electron';
import AdmZip from 'adm-zip';
import type { InstalledVersion, DownloadProgress } from '../types';
import { buildDownloadUrl, getArchiveFileName } from './github';
import { getFrpFolderName, getFrpBinaryName, getFrpOs } from './platform';

const execFileAsync = promisify(execFile);

export function getDataDir(): string {
  const dir = path.join(app.getPath('userData'), 'frp-versions');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getVersionDir(version: string, arch: string): string {
  return path.join(getDataDir(), `${version}_${arch}`);
}

function getBinaryPaths(version: string, arch: string) {
  const folder = getFrpFolderName(version, arch as 'amd64' | 'arm64');
  const versionDir = getVersionDir(version, arch);
  return {
    frpc: path.join(versionDir, folder, getFrpBinaryName('frpc')),
    frps: path.join(versionDir, folder, getFrpBinaryName('frps')),
  };
}

export function getInstalledVersions(): InstalledVersion[] {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) return [];

  const versions: InstalledVersion[] = [];
  const entries = fs.readdirSync(dataDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const match = entry.name.match(/^(.+)_(amd64|arm64)$/);
    if (!match) continue;

    const metaPath = path.join(dataDir, entry.name, '.meta.json');
    let installedAt = '';
    if (fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        installedAt = meta.installedAt || '';
      } catch {
        /* ignore */
      }
    }

    versions.push({
      version: match[1],
      arch: match[2],
      path: path.join(dataDir, entry.name),
      installedAt,
    });
  }

  return versions.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));
}

function downloadFile(
  url: string,
  dest: string,
  onProgress: (downloaded: number, total: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    const protocol = url.startsWith('https') ? https : http;

    const request = protocol.get(url, { headers: { 'User-Agent': 'LongLong-FRP-Manager' } }, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        const redirectUrl = response.headers.location;
        if (redirectUrl) {
          file.close();
          fs.unlinkSync(dest);
          downloadFile(redirectUrl, dest, onProgress).then(resolve).catch(reject);
          return;
        }
      }

      if (response.statusCode !== 200) {
        file.close();
        fs.unlinkSync(dest);
        reject(new Error(`下载失败: HTTP ${response.statusCode}`));
        return;
      }

      const total = parseInt(response.headers['content-length'] || '0', 10);
      let downloaded = 0;

      response.on('data', (chunk: Buffer) => {
        downloaded += chunk.length;
        onProgress(downloaded, total);
      });

      response.pipe(file);

      file.on('finish', () => {
        file.close();
        resolve();
      });
    });

    request.on('error', (err) => {
      file.close();
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      reject(err);
    });
  });
}

async function extractArchive(archivePath: string, destDir: string): Promise<void> {
  if (archivePath.endsWith('.zip')) {
    const zip = new AdmZip(archivePath);
    zip.extractAllTo(destDir, true);
    return;
  }
  await execFileAsync('tar', ['-xzf', archivePath, '-C', destDir]);
}

export async function downloadAndExtract(
  version: string,
  arch: string,
  onProgress: (progress: DownloadProgress) => void
): Promise<void> {
  const versionDir = getVersionDir(version, arch);
  const { frpc: frpcPath, frps: frpsPath } = getBinaryPaths(version, arch);

  if (fs.existsSync(frpcPath) && fs.existsSync(frpsPath)) {
    onProgress({ version, percent: 100, downloaded: 0, total: 0, status: 'done' });
    return;
  }

  const url = buildDownloadUrl(version, arch as 'amd64' | 'arm64');
  const archiveName = getArchiveFileName(version, arch as 'amd64' | 'arm64');
  const tempDir = path.join(getDataDir(), '.tmp');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  const archivePath = path.join(tempDir, archiveName);

  onProgress({ version, percent: 0, downloaded: 0, total: 0, status: 'downloading' });

  await downloadFile(url, archivePath, (downloaded, total) => {
    const percent = total > 0 ? Math.round((downloaded / total) * 90) : 0;
    onProgress({ version, percent, downloaded, total, status: 'downloading' });
  });

  onProgress({ version, percent: 92, downloaded: 0, total: 0, status: 'extracting', message: '正在解压...' });

  if (!fs.existsSync(versionDir)) {
    fs.mkdirSync(versionDir, { recursive: true });
  }

  await extractArchive(archivePath, versionDir);

  const meta = { version, arch, os: getFrpOs(), installedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(versionDir, '.meta.json'), JSON.stringify(meta, null, 2));

  fs.unlinkSync(archivePath);

  onProgress({ version, percent: 100, downloaded: 0, total: 0, status: 'done' });
}

export async function deleteInstalledVersion(version: string, arch: string): Promise<void> {
  const versionDir = getVersionDir(version, arch);
  if (fs.existsSync(versionDir)) {
    fs.rmSync(versionDir, { recursive: true, force: true });
  }
}

export function getFrpBinaryPath(version: string, arch: string, type: 'frpc' | 'frps'): string {
  return getBinaryPaths(version, arch)[type];
}
