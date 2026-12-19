import { getTrialDaysRemaining, SIMULATED_TEST_KEY } from '../licensing/license-service';
import {
  MIN_ATTENUATION_DB,
  type AudioRouteResponse,
  type AudioRouteState,
  type ExtensionSettings,
  type RuntimeMessage,
  type SettingsResponse,
  type TabSessionInfo
} from '../shared/types';

const btnPlanPill = document.getElementById('btn-plan-pill') as HTMLButtonElement | null;
const licenseDrawerEl = document.getElementById('license-drawer');
const tabMicBtn = document.getElementById('tab-mic') as HTMLButtonElement | null;
const tabAudioBtn = document.getElementById('tab-audio') as HTMLButtonElement | null;
const panelMicEl = document.getElementById('panel-mic');
const panelAudioEl = document.getElementById('panel-audio');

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

const btnCaptureTab = document.getElementById('btn-capture-tab') as HTMLButtonElement | null;
const routeErrorEl = document.getElementById('route-error');
const sessionsEmptyEl = document.getElementById('sessions-empty');
const sessionsListEl = document.getElementById('sessions-list');
const btnReleaseAll = document.getElementById('btn-release-all') as HTMLButtonElement | null;

let currentSettings: ExtensionSettings | null = null;
let currentRouteState: AudioRouteState = { sessions: [], devices: [], setSinkIdSupported: true };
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

function showRouteError(message: string | undefined): void {
  if (!routeErrorEl) {
    return;
  }
  if (!message) {
    routeErrorEl.hidden = true;
    routeErrorEl.textContent = '';
    return;
  }
  routeErrorEl.hidden = false;
  routeErrorEl.textContent = message;
}

function showUpgradeNotice(visible: boolean): void {
  if (upgradeNoticeEl) {
    upgradeNoticeEl.hidden = !visible;
  }
}

function setActiveTab(tab: 'mic' | 'audio'): void {
  const isMic = tab === 'mic';
  tabMicBtn?.classList.toggle('tab-btn--active', isMic);
  tabAudioBtn?.classList.toggle('tab-btn--active', !isMic);
  if (panelMicEl) {
    panelMicEl.hidden = !isMic;
  }
  if (panelAudioEl) {
    panelAudioEl.hidden = isMic;
  }
}

function renderSettings(settings: ExtensionSettings, error?: string): void {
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

  if (btnPlanPill) {
    if (isPro) {
      btnPlanPill.textContent = 'Pro';
      btnPlanPill.className = 'plan-pill plan-pill--pro';
    } else if (tier === 'trial') {
      const days = getTrialDaysRemaining(settings.license);
      btnPlanPill.textContent = `Prueba: ${days}d`;
      btnPlanPill.className = 'plan-pill';
    } else {
      btnPlanPill.textContent = 'Gratis';
      btnPlanPill.className = 'plan-pill plan-pill--free';
    }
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
  renderAudioRoute(currentRouteState);
}

function buildSessionCard(session: TabSessionInfo, state: AudioRouteState): HTMLElement {
  const card = document.createElement('div');
  card.className = 'session-card';

  const top = document.createElement('div');
  top.className = 'session-top';

  const titleEl = document.createElement('span');
  titleEl.className = 'session-title';
  titleEl.textContent = session.title;
  titleEl.title = session.title;

  const actions = document.createElement('div');
  actions.className = 'session-actions';

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = session.muted ? 'btn btn--sm btn--muted' : 'btn btn--sm btn--ghost';
  muteBtn.style.width = 'auto';
  muteBtn.style.marginTop = '0';
  muteBtn.textContent = session.muted ? 'Silenciado' : 'Mute';
  muteBtn.addEventListener('click', () => {
    sendAudioRouteAction({ type: 'SET_TAB_MUTE', tabId: session.tabId, muted: !session.muted });
  });

  const releaseBtn = document.createElement('button');
  releaseBtn.type = 'button';
  releaseBtn.className = 'btn btn--sm btn--ghost';
  releaseBtn.style.width = 'auto';
  releaseBtn.style.marginTop = '0';
  releaseBtn.textContent = 'Quitar';
  releaseBtn.addEventListener('click', () => {
    sendAudioRouteAction({ type: 'RELEASE_TAB', tabId: session.tabId });
  });

  actions.append(muteBtn, releaseBtn);
  top.append(titleEl, actions);

  const volRow = document.createElement('div');
  volRow.className = 'session-vol-row';

  const volSlider = document.createElement('input');
  volSlider.type = 'range';
  volSlider.min = '0';
  volSlider.max = '100';
  volSlider.value = String(Math.round(session.volume * 100));

  const volVal = document.createElement('span');
  volVal.className = 'session-vol-val';
  volVal.textContent = `${Math.round(session.volume * 100)}%`;

  volSlider.addEventListener('input', () => {
    const pct = Number(volSlider.value);
    const nextVolume = pct / 100;
    volVal.textContent = `${pct}%`;
    session.volume = nextVolume;
    chrome.runtime.sendMessage({
      type: 'SET_TAB_VOLUME',
      tabId: session.tabId,
      volume: nextVolume
    } satisfies RuntimeMessage);
  });

  volRow.append(volSlider, volVal);

  const sinkSelect = document.createElement('select');
  sinkSelect.className = 'sink-select';

  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = state.setSinkIdSupported
    ? 'Salida: Predeterminada del sistema'
    : 'Salida: Predeterminada (setSinkId no soportado)';
  sinkSelect.append(defaultOpt);

  const isFreeExpired = currentSettings?.license.tier === 'free';
  for (const device of state.devices) {
    if (device.deviceId === 'default') {
      continue;
    }
    const opt = document.createElement('option');
    opt.value = device.deviceId;
    opt.textContent = isFreeExpired ? `🔒 ${device.label} (Pro)` : device.label;
    sinkSelect.append(opt);
  }
  sinkSelect.value = session.sinkId;
  sinkSelect.disabled = !state.setSinkIdSupported;

  sinkSelect.addEventListener('change', () => {
    const chosenSink = sinkSelect.value;
    if (isFreeExpired && chosenSink !== '') {
      sinkSelect.value = session.sinkId;
      showRouteError('Tu prueba de 7 días terminó. Mejora a Pro para elegir salida física.');
      if (licenseDrawerEl) {
        licenseDrawerEl.hidden = false;
      }
      return;
    }
    sendAudioRouteAction({ type: 'SET_TAB_SINK', tabId: session.tabId, sinkId: chosenSink });
  });

  card.append(top, volRow, sinkSelect);

  if (session.routeStatus === 'muted_disconnected' && session.statusNote) {
    const warn = document.createElement('div');
    warn.className = 'notice-warn';
    warn.textContent = session.statusNote;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn btn--sm btn--primary';
    confirmBtn.style.marginTop = '6px';
    confirmBtn.style.width = '100%';
    confirmBtn.textContent = 'Confirmar salida predeterminada';
    confirmBtn.addEventListener('click', () => {
      sendAudioRouteAction({ type: 'CONFIRM_FALLBACK_SINK', tabId: session.tabId });
    });

    warn.append(confirmBtn);
    card.append(warn);
  }

  return card;
}

function renderAudioRoute(state: AudioRouteState, error?: string): void {
  currentRouteState = state;
  showRouteError(error);

  const hasSessions = state.sessions.length > 0;
  if (sessionsEmptyEl) {
    sessionsEmptyEl.hidden = hasSessions;
  }
  if (btnReleaseAll) {
    btnReleaseAll.hidden = !hasSessions;
  }

  if (!sessionsListEl) {
    return;
  }
  sessionsListEl.replaceChildren(...state.sessions.map((s) => buildSessionCard(s, state)));
}

function sendSettingsAction(message: RuntimeMessage): void {
  chrome.runtime.sendMessage(message, (response: SettingsResponse | undefined) => {
    if (chrome.runtime.lastError || !response) {
      return;
    }
    renderSettings(response.settings, response.error);
  });
}

function sendAudioRouteAction(message: RuntimeMessage): void {
  chrome.runtime.sendMessage(message, (response: AudioRouteResponse | undefined) => {
    if (chrome.runtime.lastError || !response) {
      return;
    }
    renderAudioRoute(response.state, response.error);
  });
}

sendSettingsAction({ type: 'GET_SETTINGS' });
sendAudioRouteAction({ type: 'GET_AUDIO_ROUTE_STATE' });

btnPlanPill?.addEventListener('click', () => {
  if (licenseDrawerEl) {
    licenseDrawerEl.hidden = !licenseDrawerEl.hidden;
  }
});

tabMicBtn?.addEventListener('click', () => setActiveTab('mic'));
tabAudioBtn?.addEventListener('click', () => {
  setActiveTab('audio');
  sendAudioRouteAction({ type: 'GET_AUDIO_ROUTE_STATE' });
});

toggleEl?.addEventListener('change', () => {
  sendSettingsAction({ type: 'SET_ENABLED', enabled: toggleEl.checked });
});

intensitySliderEl?.addEventListener('input', () => {
  if (currentSettings?.license.tier === 'free') {
    intensitySliderEl.value = String(MIN_ATTENUATION_DB);
    showUpgradeNotice(true);
    if (licenseDrawerEl) {
      licenseDrawerEl.hidden = false;
    }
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
    sendSettingsAction({ type: 'SET_ATTENUATION', attenuationDb: value });
  }, 80);
});

btnCaptureTab?.addEventListener('click', () => {
  sendAudioRouteAction({ type: 'CAPTURE_ACTIVE_TAB' });
});

btnReleaseAll?.addEventListener('click', () => {
  sendAudioRouteAction({ type: 'RELEASE_ALL_TABS' });
});

btnActivate?.addEventListener('click', () => {
  const key = licenseInputEl?.value ?? '';
  sendSettingsAction({ type: 'ACTIVATE_LICENSE', licenseKey: key });
});

btnSimPay?.addEventListener('click', () => {
  sendSettingsAction({ type: 'ACTIVATE_LICENSE', licenseKey: SIMULATED_TEST_KEY });
});

btnExpireTrial?.addEventListener('click', () => {
  sendSettingsAction({ type: 'EXPIRE_TRIAL_TEST' });
});

btnResetTrial?.addEventListener('click', () => {
  sendSettingsAction({ type: 'RESET_TRIAL_TEST' });
});
