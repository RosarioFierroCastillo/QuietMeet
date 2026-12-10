import { getTrialDaysRemaining, SIMULATED_TEST_KEY } from '../licensing/license-service';
import {
  MIN_ATTENUATION_DB,
  type ExtensionSettings,
  type RuntimeMessage,
  type SettingsResponse
} from '../shared/types';

const toggleEl = document.getElementById('toggle-enabled') as HTMLInputElement | null;
const statusEl = document.getElementById('status-text');
const badgeEl = document.getElementById('status-badge');
const intensityBoxEl = document.getElementById('intensity-box');
const intensitySliderEl = document.getElementById('intensity-slider') as HTMLInputElement | null;
const intensityLabelEl = document.getElementById('intensity-label');
const upgradeNoticeEl = document.getElementById('upgrade-notice');
const tierLabelEl = document.getElementById('tier-label');
const tierMetaEl = document.getElementById('tier-meta');
const unlockControlsEl = document.getElementById('unlock-controls');
const licenseInputEl = document.getElementById('license-input') as HTMLInputElement | null;
const btnActivate = document.getElementById('btn-activate') as HTMLButtonElement | null;
const btnSimPay = document.getElementById('btn-sim-pay') as HTMLButtonElement | null;
const btnExpireTrial = document.getElementById('btn-expire-trial') as HTMLButtonElement | null;
const btnResetTrial = document.getElementById('btn-reset-trial') as HTMLButtonElement | null;
const licenseErrorEl = document.getElementById('license-error');

let currentSettings: ExtensionSettings | null = null;
let intensityDebounceId: number | null = null;

function formatIntensityLabel(db: number): string {
  if (db <= 18) {
    return `Natural (${db} dB)`;
  }
  if (db <= 32) {
    return `Balanceado (${db} dB)`;
  }
  return `Fuerte (${db} dB)`;
}

function showLicenseError(message: string | undefined): void {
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

function showUpgradeNotice(visible: boolean): void {
  if (upgradeNoticeEl) {
    upgradeNoticeEl.hidden = !visible;
  }
}

function renderState(settings: ExtensionSettings, error?: string): void {
  currentSettings = settings;
  const tier = settings.license.tier;
  const isFreeExpired = tier === 'free';
  const isPro = tier === 'pro';

  if (toggleEl) {
    toggleEl.checked = settings.enabled;
  }
  if (badgeEl) {
    badgeEl.textContent = settings.enabled ? 'ON' : 'OFF';
    badgeEl.className = settings.enabled ? 'badge badge--active' : 'badge badge--bypass';
  }
  if (statusEl) {
    statusEl.textContent = settings.enabled
      ? `Activo: DeepFilterNet 3 (${settings.attenuationDb} dB).`
      : 'Desactivado: usando micrófono original.';
  }

  intensityBoxEl?.classList.toggle('intensity-box--locked', isFreeExpired);

  const displayedDb = isFreeExpired ? MIN_ATTENUATION_DB : settings.attenuationDb;
  if (intensitySliderEl) {
    intensitySliderEl.value = String(displayedDb);
  }
  if (intensityLabelEl) {
    intensityLabelEl.textContent = isFreeExpired
      ? `Mínimo fijo (${MIN_ATTENUATION_DB} dB)`
      : formatIntensityLabel(displayedDb);
  }

  if (!isFreeExpired) {
    showUpgradeNotice(false);
  }

  if (tierLabelEl && tierMetaEl) {
    if (isPro) {
      tierLabelEl.textContent = 'Plan: Pro (Activo)';
      tierMetaEl.textContent = settings.license.licenseKey ?? '';
    } else if (tier === 'trial') {
      const days = getTrialDaysRemaining(settings.license);
      tierLabelEl.textContent = 'Prueba gratis';
      tierMetaEl.textContent = `${days} ${days === 1 ? 'día restante' : 'días restantes'}`;
    } else {
      tierLabelEl.textContent = 'Plan: Gratis (Prueba finalizada)';
      tierMetaEl.textContent = `Tope ${MIN_ATTENUATION_DB} dB`;
    }
  }

  if (unlockControlsEl) {
    unlockControlsEl.hidden = isPro;
  }
  if (btnExpireTrial) {
    btnExpireTrial.hidden = isFreeExpired;
  }
  if (btnResetTrial) {
    btnResetTrial.hidden = tier === 'trial';
  }

  showLicenseError(error);
}

function sendAction(message: RuntimeMessage): void {
  chrome.runtime.sendMessage(message, (response: SettingsResponse | undefined) => {
    if (chrome.runtime.lastError || !response) {
      return;
    }
    renderState(response.settings, response.error);
  });
}

sendAction({ type: 'GET_SETTINGS' });

toggleEl?.addEventListener('change', () => {
  sendAction({ type: 'SET_ENABLED', enabled: toggleEl.checked });
});

intensitySliderEl?.addEventListener('input', () => {
  if (currentSettings?.license.tier === 'free') {
    intensitySliderEl.value = String(MIN_ATTENUATION_DB);
    showUpgradeNotice(true);
    return;
  }

  const value = Number(intensitySliderEl.value);
  if (intensityLabelEl) {
    intensityLabelEl.textContent = formatIntensityLabel(value);
  }
  if (intensityDebounceId !== null) {
    window.clearTimeout(intensityDebounceId);
  }
  intensityDebounceId = window.setTimeout(() => {
    intensityDebounceId = null;
    sendAction({ type: 'SET_ATTENUATION', attenuationDb: value });
  }, 80);
});

btnActivate?.addEventListener('click', () => {
  const key = licenseInputEl?.value ?? '';
  sendAction({ type: 'ACTIVATE_LICENSE', licenseKey: key });
});

btnSimPay?.addEventListener('click', () => {
  sendAction({ type: 'ACTIVATE_LICENSE', licenseKey: SIMULATED_TEST_KEY });
});

btnExpireTrial?.addEventListener('click', () => {
  sendAction({ type: 'EXPIRE_TRIAL_TEST' });
});

btnResetTrial?.addEventListener('click', () => {
  sendAction({ type: 'RESET_TRIAL_TEST' });
});
