import { SIMULATED_TEST_KEY } from '../licensing/license-service';
import type { ExtensionSettings, NoiseEngine, RuntimeMessage, SettingsResponse } from '../shared/types';

const toggleEl = document.getElementById('toggle-enabled') as HTMLInputElement | null;
const statusEl = document.getElementById('status-text');
const badgeEl = document.getElementById('status-badge');
const btnRnnoise = document.getElementById('btn-engine-rnnoise') as HTMLButtonElement | null;
const btnDf3 = document.getElementById('btn-engine-df3') as HTMLButtonElement | null;
const df3MetaEl = document.getElementById('df3-meta');
const tierLabelEl = document.getElementById('tier-label');
const tierKeyEl = document.getElementById('tier-key');
const unlockControlsEl = document.getElementById('unlock-controls');
const licenseInputEl = document.getElementById('license-input') as HTMLInputElement | null;
const btnActivate = document.getElementById('btn-activate') as HTMLButtonElement | null;
const btnSimPay = document.getElementById('btn-sim-pay') as HTMLButtonElement | null;
const btnDeactivate = document.getElementById('btn-deactivate') as HTMLButtonElement | null;
const licenseErrorEl = document.getElementById('license-error');

let currentSettings: ExtensionSettings | null = null;

function showError(message: string | undefined): void {
  if (!licenseErrorEl) {
    return;
  }
  if (!message) {
    licenseErrorEl.hidden = true;
    licenseErrorEl.textContent = '';
    return;
  }
  licenseErrorEl.hidden = false;
  licenseErrorEl.textContent = message;
}

function renderState(settings: ExtensionSettings, error?: string): void {
  currentSettings = settings;
  const isPro = settings.license.tier === 'pro';

  if (toggleEl) {
    toggleEl.checked = settings.enabled;
  }
  if (badgeEl) {
    badgeEl.textContent = settings.enabled ? 'ON' : 'OFF';
    badgeEl.className = settings.enabled ? 'badge badge--active' : 'badge badge--bypass';
  }
  if (statusEl) {
    const engineLabel = settings.engine === 'deepfilternet3' ? 'DeepFilterNet 3' : 'RNNoise';
    statusEl.textContent = settings.enabled
      ? `Active: filtering with ${engineLabel}.`
      : 'Bypassed: using original microphone audio.';
  }

  btnRnnoise?.classList.toggle('engine-btn--selected', settings.engine === 'rnnoise');
  btnDf3?.classList.toggle('engine-btn--selected', settings.engine === 'deepfilternet3');

  if (df3MetaEl) {
    df3MetaEl.textContent = isPro ? 'Pro · Unlocked' : 'Pro · Locked';
  }
  if (tierLabelEl) {
    tierLabelEl.textContent = isPro ? 'Plan: Pro (Active)' : 'Plan: Free';
  }
  if (tierKeyEl) {
    tierKeyEl.textContent = isPro && settings.license.licenseKey ? settings.license.licenseKey : '';
  }
  if (unlockControlsEl) {
    unlockControlsEl.hidden = isPro;
  }
  if (btnDeactivate) {
    btnDeactivate.hidden = !isPro;
  }

  showError(error);
}

function sendAction(message: RuntimeMessage): void {
  chrome.runtime.sendMessage(message, (response: SettingsResponse | undefined) => {
    if (chrome.runtime.lastError || !response) {
      return;
    }
    renderState(response.settings, response.error);
  });
}

function selectEngine(engine: NoiseEngine): void {
  if (engine === 'deepfilternet3' && currentSettings?.license.tier !== 'pro') {
    showError(`Unlock Pro to test DeepFilterNet 3 (key: ${SIMULATED_TEST_KEY}).`);
    licenseInputEl?.focus();
    return;
  }
  sendAction({ type: 'SET_ENGINE', engine });
}

sendAction({ type: 'GET_SETTINGS' });

toggleEl?.addEventListener('change', () => {
  sendAction({ type: 'SET_ENABLED', enabled: toggleEl.checked });
});

btnRnnoise?.addEventListener('click', () => {
  selectEngine('rnnoise');
});

btnDf3?.addEventListener('click', () => {
  selectEngine('deepfilternet3');
});

btnActivate?.addEventListener('click', () => {
  const key = licenseInputEl?.value ?? '';
  sendAction({ type: 'ACTIVATE_LICENSE', licenseKey: key });
});

btnSimPay?.addEventListener('click', () => {
  sendAction({ type: 'ACTIVATE_LICENSE', licenseKey: SIMULATED_TEST_KEY });
});

btnDeactivate?.addEventListener('click', () => {
  sendAction({ type: 'DEACTIVATE_LICENSE' });
});
