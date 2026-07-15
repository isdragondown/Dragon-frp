import os from 'os';

export type FrpOs = 'darwin' | 'windows';
export type FrpArch = 'amd64' | 'arm64';

export function getFrpOs(): FrpOs {
  return process.platform === 'darwin' ? 'darwin' : 'windows';
}

export function getSystemArch(): FrpArch {
  const arch = os.arch();
  if (arch === 'arm64') return 'arm64';
  return 'amd64';
}

export function getFrpFolderName(version: string, arch: FrpArch): string {
  return `frp_${version}_${getFrpOs()}_${arch}`;
}

export function getFrpBinaryName(type: 'frpc' | 'frps'): string {
  return process.platform === 'win32' ? `${type}.exe` : type;
}
