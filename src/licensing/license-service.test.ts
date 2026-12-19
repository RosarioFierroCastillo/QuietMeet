import { describe, expect, it } from 'vitest';
import { MIN_ATTENUATION_DB } from '../shared/types';
import {
  canAdjustIntensity,
  canUseCustomSink,
  createInitialTrialState,
  expireTrialForTesting,
  getEffectiveAttenuationDb,
  getTrialDaysRemaining,
  resolveEffectiveLicense,
  SIMULATED_TEST_KEY,
  validateLicenseKey
} from './license-service';

describe('license-service (7-day trial -> free cap -> pro)', () => {
  it('starts a 7-day trial allowing intensity adjustment', () => {
    const start = new Date('2026-12-01T00:00:00.000Z');
    const trial = createInitialTrialState(start);

    expect(trial.tier).toBe('trial');
    expect(getTrialDaysRemaining(trial, start)).toBe(7);
    expect(canAdjustIntensity(trial, start)).toBe(true);
    expect(canUseCustomSink(trial, start)).toBe(true);
    expect(getEffectiveAttenuationDb(36, trial, start)).toBe(36);
  });

  it('caps attenuation to minimum 10 dB when 7-day trial expires', () => {
    const start = new Date('2026-12-01T00:00:00.000Z');
    const after7Days = new Date('2026-12-08T00:00:01.000Z');
    const trial = createInitialTrialState(start);

    const expired = resolveEffectiveLicense(trial, after7Days);
    expect(expired.tier).toBe('free');
    expect(getTrialDaysRemaining(expired, after7Days)).toBe(0);
    expect(canAdjustIntensity(expired, after7Days)).toBe(false);
    expect(canUseCustomSink(expired, after7Days)).toBe(false);
    expect(getEffectiveAttenuationDb(45, expired, after7Days)).toBe(MIN_ATTENUATION_DB);
  });

  it('unlocks intensity adjustment with valid Pro license key', async () => {
    const start = new Date('2026-12-01T00:00:00.000Z');
    const expired = expireTrialForTesting(createInitialTrialState(start), start);
    expect(canAdjustIntensity(expired, start)).toBe(false);

    const invalid = await validateLicenseKey('invalid', expired, start);
    expect(invalid.valid).toBe(false);
    expect(invalid.state.tier).toBe('free');

    const valid = await validateLicenseKey(SIMULATED_TEST_KEY, expired, start);
    expect(valid.valid).toBe(true);
    expect(valid.state.tier).toBe('pro');
    expect(canAdjustIntensity(valid.state, start)).toBe(true);
    expect(getEffectiveAttenuationDb(40, valid.state, start)).toBe(40);
  });
});
