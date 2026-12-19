import { AudioRouteSessionManager } from './session-manager';
import type { AudioRouteResponse, OffscreenCommand } from '../shared/types';

const manager = new AudioRouteSessionManager();

async function handleCommand(cmd: OffscreenCommand): Promise<AudioRouteResponse> {
  switch (cmd.type) {
    case 'GET_STATE':
      await manager.refreshDevices();
      return { state: manager.getState() };

    case 'REFRESH_DEVICES':
      await manager.refreshDevices();
      return { state: manager.getState() };

    case 'START_TAB_CAPTURE':
      return manager.startCapture(cmd.tabId, cmd.title, cmd.streamId);

    case 'SET_TAB_VOLUME':
      return manager.setVolume(cmd.tabId, cmd.volume);

    case 'SET_TAB_MUTE':
      return manager.setMute(cmd.tabId, cmd.muted);

    case 'SET_TAB_SINK':
      return manager.setSink(cmd.tabId, cmd.sinkId);

    case 'CONFIRM_FALLBACK_SINK':
      return manager.confirmFallbackSink(cmd.tabId);

    case 'RELEASE_TAB':
      return manager.releaseTab(cmd.tabId);

    case 'RELEASE_ALL_TABS':
      return manager.releaseAll();
  }
}

function isOffscreenCommand(message: unknown): message is OffscreenCommand {
  if (typeof message !== 'object' || message === null) {
    return false;
  }
  return (message as Partial<OffscreenCommand>).target === 'offscreen';
}

chrome.runtime.onMessage.addListener(
  (
    message: unknown,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: AudioRouteResponse) => void
  ): boolean => {
    if (!isOffscreenCommand(message)) {
      return false;
    }
    void handleCommand(message)
      .then(sendResponse)
      .catch((error: unknown) => {
        const msg = error instanceof Error ? error.message : 'Offscreen audio error.';
        sendResponse({ state: manager.getState(), error: msg });
      });
    return true;
  }
);
