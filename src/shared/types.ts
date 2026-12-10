export type PlanTier = 'trial' | 'free' | 'pro';

export interface LicenseState {
  tier: PlanTier;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  licenseKey: string | null;
  activatedAt: string | null;
}

export const TRIAL_DURATION_DAYS = 7;
export const MIN_ATTENUATION_DB = 10;
export const MAX_ATTENUATION_DB = 60;
export const DEFAULT_ATTENUATION_DB = 24;

export function clampAttenuationDb(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_ATTENUATION_DB;
  }
  return Math.min(MAX_ATTENUATION_DB, Math.max(MIN_ATTENUATION_DB, Math.round(value)));
}

export interface ExtensionSettings {
  enabled: boolean;
  attenuationDb: number;
  license: LicenseState;
}

export type RuntimeMessage =
  | { type: 'GET_SETTINGS' }
  | { type: 'SET_ENABLED'; enabled: boolean }
  | { type: 'SET_ATTENUATION'; attenuationDb: number }
  | { type: 'ACTIVATE_LICENSE'; licenseKey: string }
  | { type: 'EXPIRE_TRIAL_TEST' }
  | { type: 'RESET_TRIAL_TEST' };

export interface SettingsResponse {
  settings: ExtensionSettings;
  error?: string;
}

export const STORAGE_KEY = 'quietMeetSettings';
