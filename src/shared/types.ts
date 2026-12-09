export type NoiseEngine = 'rnnoise' | 'deepfilternet3';
export type LicenseTier = 'free' | 'pro';

export interface LicenseState {
  tier: LicenseTier;
  licenseKey: string | null;
  activatedAt: string | null;
}

export interface ExtensionSettings {
  enabled: boolean;
  engine: NoiseEngine;
  license: LicenseState;
}

export type RuntimeMessage =
  | { type: 'GET_SETTINGS' }
  | { type: 'SET_ENABLED'; enabled: boolean }
  | { type: 'SET_ENGINE'; engine: NoiseEngine }
  | { type: 'ACTIVATE_LICENSE'; licenseKey: string }
  | { type: 'DEACTIVATE_LICENSE' };

export interface SettingsResponse {
  settings: ExtensionSettings;
  error?: string;
}

export const DEFAULT_LICENSE_STATE: LicenseState = {
  tier: 'free',
  licenseKey: null,
  activatedAt: null
};

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  engine: 'rnnoise',
  license: DEFAULT_LICENSE_STATE
};

export const STORAGE_KEY = 'meetNoiseReducerSettings';
