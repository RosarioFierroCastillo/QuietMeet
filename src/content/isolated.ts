import {
  DEFAULT_ATTENUATION_DB,
  STORAGE_KEY,
  type ExtensionSettings,
  type RuntimeMessage,
  type SettingsResponse
} from '../shared/types';

function postConfigToMain(enabled: boolean, attenuationDb: number): void {
  window.postMessage(
    {
      source: 'meet-noise-reducer-isolated',
      enabled,
      attenuationDb,
      dfWorkletUrl: chrome.runtime.getURL('df-worklet.js'),
      dfWasmUrl: chrome.runtime.getURL('df_bg.wasm')
    },
    window.location.origin
  );
}

const getSettingsMsg: RuntimeMessage = { type: 'GET_SETTINGS' };

chrome.runtime.sendMessage(getSettingsMsg, (response: SettingsResponse | undefined) => {
  if (chrome.runtime.lastError || !response) {
    postConfigToMain(true, DEFAULT_ATTENUATION_DB);
    return;
  }
  postConfigToMain(response.settings.enabled, response.settings.attenuationDb);
});

chrome.storage.onChanged.addListener(
  (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
    if (areaName !== 'local') {
      return;
    }
    const change = changes[STORAGE_KEY];
    if (!change) {
      return;
    }
    const nextSettings = change.newValue as Partial<ExtensionSettings> | undefined;
    if (typeof nextSettings?.enabled === 'boolean') {
      const db =
        typeof nextSettings.attenuationDb === 'number'
          ? nextSettings.attenuationDb
          : DEFAULT_ATTENUATION_DB;
      postConfigToMain(nextSettings.enabled, db);
    }
  }
);
