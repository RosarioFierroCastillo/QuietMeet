import { DEFAULT_LICENSE_STATE, type LicenseState, type NoiseEngine } from '../shared/types';

export const SIMULATED_TEST_KEY = 'PRO-TEST-2026';
const KEY_PATTERN = /^PRO-[A-Z0-9]{4,}-[A-Z0-9]{4,}$/;

export interface LicenseValidationResult {
  valid: boolean;
  state: LicenseState;
  error?: string;
}

export function canUseEngine(engine: NoiseEngine, license: LicenseState): boolean {
  if (engine === 'rnnoise') {
    return true;
  }
  return license.tier === 'pro';
}

export async function validateLicenseKey(rawKey: string): Promise<LicenseValidationResult> {
  const normalized = rawKey.trim().toUpperCase();
  if (!KEY_PATTERN.test(normalized)) {
    return {
      valid: false,
      state: DEFAULT_LICENSE_STATE,
      error: `Invalid key format. Use test key: ${SIMULATED_TEST_KEY}`
    };
  }

  // Simulated local validation; replace with Lemon Squeezy / Stripe API call in production.
  return {
    valid: true,
    state: {
      tier: 'pro',
      licenseKey: normalized,
      activatedAt: new Date().toISOString()
    }
  };
}
