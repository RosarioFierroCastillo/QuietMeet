import {
  canAdjustIntensity,
  canUseCustomSink,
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
  type AudioRouteResponse,
  type ExtensionSettings,
  type OffscreenCommand,
  type RuntimeMessage,
  type SettingsResponse
} from '../shared/types';

const OFFSCREEN_PATH = 'offscreen.html';
let creatingOffscreen: Promise<void> | null = null;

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

async function hasOffscreenDocument(): Promise<boolean> {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_PATH);
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl]
  });
  return contexts.length > 0;
}

async function ensureOffscreenDocument(): Promise<void> {
  if (await hasOffscreenDocument()) {
    return;
  }
  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }
  creatingOffscreen = chrome.offscreen.createDocument({
    url: OFFSCREEN_PATH,
    reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
    justification: 'Per-tab audio volume and output routing in AudioRoute.'
  });
  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function sendToOffscreen(command: OffscreenCommand): Promise<AudioRouteResponse> {
  await ensureOffscreenDocument();
  return chrome.runtime.sendMessage(command) as Promise<AudioRouteResponse>;
}

async function getActiveTab(): Promise<{ id: number; title: string } | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const active = tabs[0];
  if (!active || typeof active.id !== 'number') {
    return null;
  }
  return {
    id: active.id,
    title: active.title ?? `Pestaña ${active.id}`
  };
}

async function getMediaStreamId(targetTabId: number): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    chrome.tabCapture.getMediaStreamId({ targetTabId }, (streamId: string) => {
      if (chrome.runtime.lastError || !streamId) {
        reject(new Error(chrome.runtime.lastError?.message ?? 'No se pudo capturar la pestaña.'));
        return;
      }
      resolve(streamId);
    });
  });
}

async function handleSettingsMessage(message: RuntimeMessage): Promise<SettingsResponse> {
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

    default:
      return { settings: current };
  }
}

async function handleAudioRouteMessage(message: RuntimeMessage): Promise<AudioRouteResponse> {
  switch (message.type) {
    case 'GET_AUDIO_ROUTE_STATE': {
      if (!(await hasOffscreenDocument())) {
        return { state: { sessions: [], devices: [], setSinkIdSupported: true } };
      }
      return sendToOffscreen({ target: 'offscreen', type: 'GET_STATE' });
    }

    case 'REFRESH_DEVICES':
      return sendToOffscreen({ target: 'offscreen', type: 'REFRESH_DEVICES' });

    case 'CAPTURE_ACTIVE_TAB': {
      const tab = await getActiveTab();
      if (!tab) {
        return {
          state: { sessions: [], devices: [], setSinkIdSupported: true },
          error: 'No hay una pestaña activa válida para capturar.'
        };
      }
      const streamId = await getMediaStreamId(tab.id);
      return sendToOffscreen({
        target: 'offscreen',
        type: 'START_TAB_CAPTURE',
        tabId: tab.id,
        title: tab.title,
        streamId
      });
    }

    case 'SET_TAB_VOLUME':
      return sendToOffscreen({
        target: 'offscreen',
        type: 'SET_TAB_VOLUME',
        tabId: message.tabId,
        volume: message.volume
      });

    case 'SET_TAB_MUTE':
      return sendToOffscreen({
        target: 'offscreen',
        type: 'SET_TAB_MUTE',
        tabId: message.tabId,
        muted: message.muted
      });

    case 'SET_TAB_SINK': {
      const current = await readSettings();
      if (!canUseCustomSink(current.license) && message.sinkId !== '') {
        const stateResp = await sendToOffscreen({ target: 'offscreen', type: 'GET_STATE' });
        return {
          state: stateResp.state,
          error: 'Tu prueba de 7 días terminó. Mejora a Pro para elegir salida física por pestaña.'
        };
      }
      return sendToOffscreen({
        target: 'offscreen',
        type: 'SET_TAB_SINK',
        tabId: message.tabId,
        sinkId: message.sinkId
      });
    }

    case 'CONFIRM_FALLBACK_SINK':
      return sendToOffscreen({
        target: 'offscreen',
        type: 'CONFIRM_FALLBACK_SINK',
        tabId: message.tabId
      });

    case 'RELEASE_TAB':
      return sendToOffscreen({
        target: 'offscreen',
        type: 'RELEASE_TAB',
        tabId: message.tabId
      });

    case 'RELEASE_ALL_TABS': {
      if (!(await hasOffscreenDocument())) {
        return { state: { sessions: [], devices: [], setSinkIdSupported: true } };
      }
      return sendToOffscreen({ target: 'offscreen', type: 'RELEASE_ALL_TABS' });
    }

    default:
      return { state: { sessions: [], devices: [], setSinkIdSupported: true } };
  }
}

function isAudioRouteMessage(message: RuntimeMessage): boolean {
  return (
    message.type === 'GET_AUDIO_ROUTE_STATE' ||
    message.type === 'CAPTURE_ACTIVE_TAB' ||
    message.type === 'SET_TAB_VOLUME' ||
    message.type === 'SET_TAB_MUTE' ||
    message.type === 'SET_TAB_SINK' ||
    message.type === 'CONFIRM_FALLBACK_SINK' ||
    message.type === 'RELEASE_TAB' ||
    message.type === 'RELEASE_ALL_TABS' ||
    message.type === 'REFRESH_DEVICES'
  );
}

function isRuntimeMessage(message: unknown): message is RuntimeMessage {
  if (typeof message !== 'object' || message === null) {
    return false;
  }
  const candidate = message as { target?: unknown; type?: unknown };
  return candidate.target !== 'offscreen' && typeof candidate.type === 'string';
}

chrome.tabs.onRemoved.addListener((tabId: number) => {
  void hasOffscreenDocument().then((exists) => {
    if (exists) {
      void sendToOffscreen({ target: 'offscreen', type: 'RELEASE_TAB', tabId });
    }
  });
});

chrome.runtime.onInstalled.addListener(() => {
  void readSettings().then((existing) => writeSettings(existing));
});

chrome.runtime.onMessage.addListener(
  (
    message: unknown,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: SettingsResponse | AudioRouteResponse) => void
  ): boolean => {
    if (!isRuntimeMessage(message)) {
      return false;
    }

    if (isAudioRouteMessage(message)) {
      void handleAudioRouteMessage(message)
        .then(sendResponse)
        .catch((error: unknown) => {
          const msg = error instanceof Error ? error.message : 'Error de AudioRoute.';
          sendResponse({
            state: { sessions: [], devices: [], setSinkIdSupported: true },
            error: msg
          });
        });
      return true;
    }

    void handleSettingsMessage(message).then(sendResponse);
    return true;
  }
);
