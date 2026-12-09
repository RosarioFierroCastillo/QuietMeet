import { canUseEngine, validateLicenseKey } from '../licensing/license-service';
import {
  DEFAULT_LICENSE_STATE,
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  type ExtensionSettings,
  type RuntimeMessage,
  type SettingsResponse
} from '../shared/types';

function normalizeSettings(raw: Partial<ExtensionSettings> | undefined): ExtensionSettings {
  const license =
    raw?.license && (raw.license.tier === 'free' || raw.license.tier === 'pro')
      ? {
          tier: raw.license.tier,
          licenseKey: raw.license.licenseKey ?? null,
          activatedAt: raw.license.activatedAt ?? null
        }
      : DEFAULT_LICENSE_STATE;

  const requestedEngine = raw?.engine === 'deepfilternet3' ? 'deepfilternet3' : 'rnnoise';
  const engine = canUseEngine(requestedEngine, license) ? requestedEngine : 'rnnoise';

  return {
    enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : DEFAULT_SETTINGS.enabled,
    engine,
    license
  };
}

async function readSettings(): Promise<ExtensionSettings> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const stored = result[STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
  return normalizeSettings(stored);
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

    case 'SET_ENGINE': {
      if (!canUseEngine(message.engine, current.license)) {
        return {
          settings: current,
          error: 'Pro license required for DeepFilterNet 3.'
        };
      }
      const next: ExtensionSettings = { ...current, engine: message.engine };
      await writeSettings(next);
      return { settings: next };
    }

    case 'ACTIVATE_LICENSE': {
      const validation = await validateLicenseKey(message.licenseKey);
      if (!validation.valid) {
        return {
          settings: current,
          error: validation.error ?? 'Invalid license key.'
        };
      }
      const next: ExtensionSettings = {
        ...current,
        engine: 'deepfilternet3',
        license: validation.state
      };
      await writeSettings(next);
      return { settings: next };
    }

    case 'DEACTIVATE_LICENSE': {
      const next: ExtensionSettings = {
        ...current,
        engine: 'rnnoise',
        license: DEFAULT_LICENSE_STATE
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
