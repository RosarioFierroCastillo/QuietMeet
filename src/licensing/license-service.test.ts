import { describe, expect, it } from 'vitest';
import { DEFAULT_LICENSE_STATE } from '../shared/types';
import { canUseEngine, SIMULATED_TEST_KEY, validateLicenseKey } from './license-service';

describe('license-service', () => {
  it('allows rnnoise on free tier and blocks deepfilternet3', () => {
    expect(canUseEngine('rnnoise', DEFAULT_LICENSE_STATE)).toBe(true);
    expect(canUseEngine('deepfilternet3', DEFAULT_LICENSE_STATE)).toBe(false);
  });

  it('activates pro tier with valid test key and rejects invalid format', async () => {
    const invalid = await validateLicenseKey('bad-key');
    expect(invalid.valid).toBe(false);
    expect(invalid.state.tier).toBe('free');

    const valid = await validateLicenseKey(`  ${SIMULATED_TEST_KEY.toLowerCase()}  `);
    expect(valid.valid).toBe(true);
    expect(valid.state.tier).toBe('pro');
    expect(canUseEngine('deepfilternet3', valid.state)).toBe(true);
  });
});
