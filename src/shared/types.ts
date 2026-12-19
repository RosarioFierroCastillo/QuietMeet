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

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
}

export interface ExtensionSettings {
  enabled: boolean;
  attenuationDb: number;
  license: LicenseState;
}

export interface AudioDeviceInfo {
  deviceId: string;
  label: string;
}

export type RouteStatus = 'default' | 'routed' | 'muted_disconnected' | 'unavailable';

export interface TabSessionInfo {
  tabId: number;
  title: string;
  volume: number;
  muted: boolean;
  sinkId: string;
  routeStatus: RouteStatus;
  statusNote?: string;
}

export interface AudioRouteState {
  sessions: TabSessionInfo[];
  devices: AudioDeviceInfo[];
  setSinkIdSupported: boolean;
}

export type RuntimeMessage =
  | { type: 'GET_SETTINGS' }
  | { type: 'SET_ENABLED'; enabled: boolean }
  | { type: 'SET_ATTENUATION'; attenuationDb: number }
  | { type: 'ACTIVATE_LICENSE'; licenseKey: string }
  | { type: 'EXPIRE_TRIAL_TEST' }
  | { type: 'RESET_TRIAL_TEST' }
  | { type: 'GET_AUDIO_ROUTE_STATE' }
  | { type: 'CAPTURE_ACTIVE_TAB' }
  | { type: 'SET_TAB_VOLUME'; tabId: number; volume: number }
  | { type: 'SET_TAB_MUTE'; tabId: number; muted: boolean }
  | { type: 'SET_TAB_SINK'; tabId: number; sinkId: string }
  | { type: 'CONFIRM_FALLBACK_SINK'; tabId: number }
  | { type: 'RELEASE_TAB'; tabId: number }
  | { type: 'RELEASE_ALL_TABS' }
  | { type: 'REFRESH_DEVICES' };

export type OffscreenCommand =
  | { target: 'offscreen'; type: 'START_TAB_CAPTURE'; tabId: number; title: string; streamId: string }
  | { target: 'offscreen'; type: 'SET_TAB_VOLUME'; tabId: number; volume: number }
  | { target: 'offscreen'; type: 'SET_TAB_MUTE'; tabId: number; muted: boolean }
  | { target: 'offscreen'; type: 'SET_TAB_SINK'; tabId: number; sinkId: string }
  | { target: 'offscreen'; type: 'CONFIRM_FALLBACK_SINK'; tabId: number }
  | { target: 'offscreen'; type: 'RELEASE_TAB'; tabId: number }
  | { target: 'offscreen'; type: 'RELEASE_ALL_TABS' }
  | { target: 'offscreen'; type: 'GET_STATE' }
  | { target: 'offscreen'; type: 'REFRESH_DEVICES' };

export interface SettingsResponse {
  settings: ExtensionSettings;
  error?: string;
}

export interface AudioRouteResponse {
  state: AudioRouteState;
  error?: string;
}

export const STORAGE_KEY = 'quietMeetSettings';
