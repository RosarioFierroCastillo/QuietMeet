import {
  canAdjustIntensity,
  createInitialTrialState,
  expireTrialForTesting,
  getEffectiveAttenuationDb,
  resolveEffectiveLicense,
  validateLicenseKey
} from '../licensing/license-service';
import {
  DEFAULT_ATTENUATION_DB,
  MIN_ATTENUATION_DB,
  STORAGE_KEY,
  type ExtensionSettings,
  type RuntimeMessage,
  type SettingsResponse
} from '../shared/types';

function normalizeSettings(raw: Partial<ExtensionSettings> | undefined): ExtensionSettings {
  const baseLicense =
    raw?.license &&
    (raw.license.tier === 'trial' || raw.license.tier === 'free' || raw.license.tier === 'pro')
      ? {
          tier: raw.license.tier,
          trialStartedAt: raw.license.trialStartedAt ?? null,
          trialEndsAt: raw.license.trialEndsAt ?? null,
          licenseKey: raw.license.licenseKey ?? null,
          activatedAt: raw.license.activatedAt ?? null
        }
      : createInitialTrialState();

  const license = resolveEffectiveLicense(baseLicense);
  const requestedDb =
    typeof raw?.attenuationDb === 'number' ? raw.attenuationDb : DEFAULT_ATTENUATION_DB;

  return {
    enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : true,
    attenuationDb: getEffectiveAttenuationDb(requestedDb, license),
    license
  };
}

async function readSettings(): Promise<ExtensionSettings> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const stored = result[STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
  const normalized = normalizeSettings(stored);
  if (stored?.license?.tier !== normalized.license.tier) {
    await writeSettings(normalized);
  }
  return normalized;
}

async function writeSettings(settings: ExtensionSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}

async function handleMessage(message: RuntimeMessage): Promise<SettingsResponse> {
  const current = await readSettings();

  switch (message.type) {
    case 'GET_SETTINGS':
      return { settings: current };

    case 'SET_ENABLED': {
      const next: ExtensionSettings = { ...current, enabled: message.enabled };
      await writeSettings(next);
      return { settings: next };
    }

    case 'SET_ATTENUATION': {
      if (!canAdjustIntensity(current.license)) {
        const capped: ExtensionSettings = {
          ...current,
          attenuationDb: MIN_ATTENUATION_DB
        };
        await writeSettings(capped);
        return {
          settings: capped,
          error: 'Tu prueba de 7 días terminó. Mejora a la versión Pro para ajustar la intensidad.'
        };
      }
      const next: ExtensionSettings = {
        ...current,
        attenuationDb: getEffectiveAttenuationDb(message.attenuationDb, current.license)
      };
      await writeSettings(next);
      return { settings: next };
    }

    case 'ACTIVATE_LICENSE': {
      const validation = await validateLicenseKey(message.licenseKey, current.license);
      if (!validation.valid) {
        return {
          settings: current,
          error: validation.error ?? 'Invalid license key.'
        };
      }
      const next: ExtensionSettings = {
        ...current,
        license: validation.state
      };
      await writeSettings(next);
      return { settings: next };
    }

    case 'EXPIRE_TRIAL_TEST': {
      const expiredLicense = expireTrialForTesting(current.license);
      const next: ExtensionSettings = {
        ...current,
        attenuationDb: MIN_ATTENUATION_DB,
        license: expiredLicense
      };
      await writeSettings(next);
      return { settings: next };
    }

    case 'RESET_TRIAL_TEST': {
      const freshTrial = createInitialTrialState();
      const next: ExtensionSettings = {
        ...current,
        attenuationDb: DEFAULT_ATTENUATION_DB,
        license: freshTrial
      };
      await writeSettings(next);
      return { settings: next };
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void readSettings().then((existing) => writeSettings(existing));
});

chrome.runtime.onMessage.addListener(
  (
    message: RuntimeMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: SettingsResponse) => void
  ): boolean => {
    void handleMessage(message).then(sendResponse);
    return true;
  }
);
