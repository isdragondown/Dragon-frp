import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { randomUUID } from 'crypto';
import type { FrpProfile } from '../types';
import { parseFrpConfig, syncEnabledProxies } from './config-parser';

const PROFILES_FILE = 'profiles.json';

function getProfilesDir(): string {
  const dir = path.join(app.getPath('userData'), 'profiles');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getProfilesFilePath(): string {
  return path.join(getProfilesDir(), PROFILES_FILE);
}

function readProfiles(): FrpProfile[] {
  const filePath = getProfilesFilePath();
  if (!fs.existsSync(filePath)) return [];
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as FrpProfile[];
  } catch {
    return [];
  }
}

function writeProfiles(profiles: FrpProfile[]): void {
  fs.writeFileSync(getProfilesFilePath(), JSON.stringify(profiles, null, 2));
}

export function getProfiles(): FrpProfile[] {
  return readProfiles()
    .map(normalizeProfile)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getProfile(id: string): FrpProfile | undefined {
  return readProfiles().find((p) => p.id === id);
}

export function getProfileConfigPath(profile: FrpProfile): string {
  const configName = profile.type === 'frpc' ? 'frpc.toml' : 'frps.toml';
  return path.join(getProfilesDir(), profile.id, configName);
}

export function saveProfileConfig(profile: FrpProfile): string {
  const profileDir = path.join(getProfilesDir(), profile.id);
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
  }
  const configPath = getProfileConfigPath(profile);
  fs.writeFileSync(configPath, profile.config, 'utf-8');
  return configPath;
}

export function saveRuntimeConfig(profile: FrpProfile, configContent: string): string {
  const profileDir = path.join(getProfilesDir(), profile.id);
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
  }
  const configName = profile.type === 'frpc' ? 'frpc.runtime.toml' : 'frps.runtime.toml';
  const configPath = path.join(profileDir, configName);
  fs.writeFileSync(configPath, configContent, 'utf-8');
  return configPath;
}

function normalizeProfile(profile: FrpProfile): FrpProfile {
  const { proxies } = parseFrpConfig(profile.config, profile.type);
  return {
    ...profile,
    enabledProxies: syncEnabledProxies(proxies, profile.enabledProxies),
  };
}

export function createProfile(
  data: Omit<FrpProfile, 'id' | 'createdAt' | 'updatedAt'>
): FrpProfile {
  const now = new Date().toISOString();
  const { proxies } = parseFrpConfig(data.config, data.type);
  const profile: FrpProfile = normalizeProfile({
    ...data,
    enabledProxies: syncEnabledProxies(proxies, data.enabledProxies),
    id: randomUUID(),
    createdAt: now,
    updatedAt: now,
  });
  const profiles = readProfiles();
  profiles.push(profile);
  writeProfiles(profiles);
  saveProfileConfig(profile);
  return profile;
}

export function updateProfile(
  id: string,
  data: Partial<Omit<FrpProfile, 'id' | 'createdAt' | 'updatedAt'>>
): FrpProfile | null {
  const profiles = readProfiles();
  const index = profiles.findIndex((p) => p.id === id);
  if (index === -1) return null;

  const merged = { ...profiles[index], ...data, updatedAt: new Date().toISOString() };
  const updated: FrpProfile = data.config
    ? normalizeProfile(merged)
    : normalizeProfile({ ...merged, enabledProxies: data.enabledProxies ?? merged.enabledProxies });
  profiles[index] = updated;
  writeProfiles(profiles);
  saveProfileConfig(updated);
  return updated;
}

export function deleteProfile(id: string): boolean {
  const profiles = readProfiles();
  const filtered = profiles.filter((p) => p.id !== id);
  if (filtered.length === profiles.length) return false;

  writeProfiles(filtered);
  const profileDir = path.join(getProfilesDir(), id);
  if (fs.existsSync(profileDir)) {
    fs.rmSync(profileDir, { recursive: true, force: true });
  }
  return true;
}
