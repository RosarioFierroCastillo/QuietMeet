import { AudioPipelineManager } from '../audio/audio-pipeline';
import type { NoiseEngine } from '../shared/types';

export const MEET_NOISE_EVENT = 'meet-noise-reducer:config';

export interface MainConfigMessage {
  source: 'meet-noise-reducer-isolated';
  enabled: boolean;
  engine: NoiseEngine;
  rnnoiseProcessorUrl: string;
  rnnoiseWasmUrl: string;
  dfWorkletUrl: string;
  dfWasmUrl: string;
}

function isMainConfigMessage(data: unknown): data is MainConfigMessage {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const candidate = data as Partial<MainConfigMessage>;
  return (
    candidate.source === 'meet-noise-reducer-isolated' &&
    typeof candidate.enabled === 'boolean' &&
    (candidate.engine === 'rnnoise' || candidate.engine === 'deepfilternet3') &&
    typeof candidate.rnnoiseProcessorUrl === 'string' &&
    typeof candidate.rnnoiseWasmUrl === 'string' &&
    typeof candidate.dfWorkletUrl === 'string' &&
    typeof candidate.dfWasmUrl === 'string'
  );
}

let pipeline: AudioPipelineManager | null = null;
let resolveConfigReady: (() => void) | null = null;
const configReadyPromise = new Promise<void>((resolve) => {
  resolveConfigReady = resolve;
});

function applyConfig(config: MainConfigMessage): void {
  if (!pipeline) {
    pipeline = new AudioPipelineManager({
      rnnoiseProcessorUrl: config.rnnoiseProcessorUrl,
      rnnoiseWasmUrl: config.rnnoiseWasmUrl,
      dfWorkletUrl: config.dfWorkletUrl,
      dfWasmUrl: config.dfWasmUrl,
      initialEnabled: config.enabled,
      initialEngine: config.engine
    });
  } else {
    pipeline.setEnabled(config.enabled);
    void pipeline
      .setEngine(config.engine)
      .then(() => {
        console.info(`[MeetNoiseReducer] Engine: ${config.engine}, enabled: ${config.enabled}`);
      })
      .catch((error: unknown) => {
        console.error('[MeetNoiseReducer] Failed to switch engine:', error);
      });
  }
  resolveConfigReady?.();
  resolveConfigReady = null;
}

window.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (event.source !== window || !isMainConfigMessage(event.data)) {
    return;
  }
  applyConfig(event.data);
  window.dispatchEvent(new CustomEvent<MainConfigMessage>(MEET_NOISE_EVENT, { detail: event.data }));
});

function waitForConfigWithTimeout(timeoutMs: number): Promise<void> {
  if (pipeline) {
    return Promise.resolve();
  }
  return Promise.race([
    configReadyPromise,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, timeoutMs);
    })
  ]);
}

function installGetUserMediaHook(): void {
  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
    return;
  }

  const originalGetUserMedia = mediaDevices.getUserMedia.bind(mediaDevices);

  mediaDevices.getUserMedia = async (constraints?: MediaStreamConstraints): Promise<MediaStream> => {
    const rawStream = await originalGetUserMedia(constraints);
    if (!constraints?.audio || rawStream.getAudioTracks().length === 0) {
      return rawStream;
    }

    await waitForConfigWithTimeout(500);
    if (!pipeline) {
      return rawStream;
    }

    try {
      const processedStream = await pipeline.processStream(rawStream);
      console.info(
        `[MeetNoiseReducer] Mic intercepted (engine: ${pipeline.getEngine()}, enabled: ${rawStream.getAudioTracks().length > 0})`
      );
      return processedStream;
    } catch (error: unknown) {
      console.error('[MeetNoiseReducer] Failed to initialize audio pipeline, falling back:', error);
      return rawStream;
    }
  };
}

installGetUserMediaHook();
