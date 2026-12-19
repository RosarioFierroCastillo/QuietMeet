import {
  clampAttenuationDb,
  MIN_ATTENUATION_DB,
  TRIAL_DURATION_DAYS,
  type LicenseState
} from '../shared/types';

export const SIMULATED_TEST_KEY = 'PRO-TEST-2026';
const KEY_PATTERN = /^PRO-[A-Z0-9]{4,}-[A-Z0-9]{4,}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface LicenseValidationResult {
  valid: boolean;
  state: LicenseState;
  error?: string;
}

export function createInitialTrialState(now: Date = new Date()): LicenseState {
  const endsAt = new Date(now.getTime() + TRIAL_DURATION_DAYS * MS_PER_DAY);
  return {
    tier: 'trial',
    trialStartedAt: now.toISOString(),
    trialEndsAt: endsAt.toISOString(),
    licenseKey: null,
    activatedAt: null
  };
}

export function resolveEffectiveLicense(license: LicenseState, now: Date = new Date()): LicenseState {
  if (license.tier === 'pro') {
    return license;
  }
  if (license.tier === 'trial' && license.trialEndsAt) {
    const endsAtMs = Date.parse(license.trialEndsAt);
    if (Number.isFinite(endsAtMs) && now.getTime() >= endsAtMs) {
      return {
        ...license,
        tier: 'free'
      };
    }
  }
  return license;
}

export function canAdjustIntensity(license: LicenseState, now: Date = new Date()): boolean {
  const effective = resolveEffectiveLicense(license, now);
  return effective.tier === 'trial' || effective.tier === 'pro';
}

export function canUseCustomSink(license: LicenseState, now: Date = new Date()): boolean {
  return canAdjustIntensity(license, now);
}

export function getEffectiveAttenuationDb(
  requestedDb: number,
  license: LicenseState,
  now: Date = new Date()
): number {
  if (!canAdjustIntensity(license, now)) {
    return MIN_ATTENUATION_DB;
  }
  return clampAttenuationDb(requestedDb);
}

export function getTrialDaysRemaining(license: LicenseState, now: Date = new Date()): number {
  const effective = resolveEffectiveLicense(license, now);
  if (effective.tier !== 'trial' || !effective.trialEndsAt) {
    return 0;
  }
  const remainingMs = Date.parse(effective.trialEndsAt) - now.getTime();
  if (remainingMs <= 0) {
    return 0;
  }
  return Math.ceil(remainingMs / MS_PER_DAY);
}

export function expireTrialForTesting(license: LicenseState, now: Date = new Date()): LicenseState {
  return {
    tier: 'free',
    trialStartedAt: license.trialStartedAt ?? now.toISOString(),
    trialEndsAt: new Date(now.getTime() - 1000).toISOString(),
    licenseKey: null,
    activatedAt: null
  };
}

export async function validateLicenseKey(
  rawKey: string,
  previousLicense: LicenseState,
  now: Date = new Date()
): Promise<LicenseValidationResult> {
  const normalized = rawKey.trim().toUpperCase();
  if (!KEY_PATTERN.test(normalized)) {
    return {
      valid: false,
      state: resolveEffectiveLicense(previousLicense, now),
      error: `Invalid key format. Use test key: ${SIMULATED_TEST_KEY}`
    };
  }

  // Simulated local validation; replace with Lemon Squeezy / Stripe API call in production.
  return {
    valid: true,
    state: {
      tier: 'pro',
      trialStartedAt: previousLicense.trialStartedAt,
      trialEndsAt: previousLicense.trialEndsAt,
      licenseKey: normalized,
      activatedAt: now.toISOString()
    }
  };
}
