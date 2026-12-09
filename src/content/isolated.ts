import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  type ExtensionSettings,
  type NoiseEngine,
  type RuntimeMessage,
  type SettingsResponse
} from '../shared/types';

function postConfigToMain(enabled: boolean, engine: NoiseEngine): void {
  window.postMessage(
    {
      source: 'meet-noise-reducer-isolated',
      enabled,
      engine,
      rnnoiseProcessorUrl: chrome.runtime.getURL('noise-processor.js'),
      rnnoiseWasmUrl: chrome.runtime.getURL('rnnoise.wasm'),
      dfWorkletUrl: chrome.runtime.getURL('df-worklet.js'),
      dfWasmUrl: chrome.runtime.getURL('df_bg.wasm')
    },
    window.location.origin
  );
}

const getSettingsMsg: RuntimeMessage = { type: 'GET_SETTINGS' };

chrome.runtime.sendMessage(getSettingsMsg, (response: SettingsResponse | undefined) => {
  if (chrome.runtime.lastError || !response) {
    postConfigToMain(DEFAULT_SETTINGS.enabled, DEFAULT_SETTINGS.engine);
    return;
  }
  postConfigToMain(response.settings.enabled, response.settings.engine);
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
    if (
      typeof nextSettings?.enabled === 'boolean' &&
      (nextSettings.engine === 'rnnoise' || nextSettings.engine === 'deepfilternet3')
    ) {
      postConfigToMain(nextSettings.enabled, nextSettings.engine);
    }
  }
);
