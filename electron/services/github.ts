import type { FrpRelease, FrpAsset } from '../types';
import { getFrpOs, type FrpArch } from './platform';

const GITHUB_API = 'https://api.github.com/repos/fatedier/frp/releases?per_page=30';

interface GitHubRelease {
  tag_name: string;
  published_at: string;
  assets: Array<{
    name: string;
    browser_download_url: string;
    size: number;
  }>;
}

function getPlatformAssetFilter(): string {
  return getFrpOs() === 'darwin' ? '_darwin_' : '_windows_';
}

export async function fetchReleases(): Promise<FrpRelease[]> {
  const response = await fetch(GITHUB_API, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'LongLong-FRP-Manager',
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub API 请求失败: ${response.status}`);
  }

  const data = (await response.json()) as GitHubRelease[];
  const platformFilter = getPlatformAssetFilter();

  return data
    .filter((release) => !release.tag_name.includes('-'))
    .map((release) => ({
      tag: release.tag_name,
      version: release.tag_name.replace(/^v/, ''),
      publishedAt: release.published_at,
      assets: release.assets
        .filter((asset) => asset.name.includes(platformFilter))
        .map(
          (asset): FrpAsset => ({
            name: asset.name,
            downloadUrl: asset.browser_download_url,
            size: asset.size,
          })
        ),
    }))
    .filter((release) => release.assets.length > 0);
}

export function buildDownloadUrl(version: string, arch: FrpArch): string {
  const osName = getFrpOs();
  if (osName === 'darwin') {
    return `https://github.com/fatedier/frp/releases/download/v${version}/frp_${version}_darwin_${arch}.tar.gz`;
  }
  return `https://github.com/fatedier/frp/releases/download/v${version}/frp_${version}_windows_${arch}.zip`;
}

export function getArchiveFileName(version: string, arch: FrpArch): string {
  const osName = getFrpOs();
  if (osName === 'darwin') {
    return `frp_${version}_darwin_${arch}.tar.gz`;
  }
  return `frp_${version}_windows_${arch}.zip`;
}
