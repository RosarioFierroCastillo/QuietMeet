import { clampAttenuationDb } from '../shared/types';

export interface AudioPipelineConfig {
  dfWorkletUrl: string;
  dfWasmUrl: string;
  initialEnabled: boolean;
  initialAttenuationDb: number;
}

interface ActiveSession {
  context: AudioContext;
  sourceNode: MediaStreamAudioSourceNode;
  workletNode: AudioWorkletNode;
  destinationNode: MediaStreamAudioDestinationNode;
  cleanupListeners: () => void;
}

const TARGET_SAMPLE_RATE = 48000;

export class AudioPipelineManager {
  private readonly config: AudioPipelineConfig;
  private enabled: boolean;
  private attenuationDb: number;
  private cachedDfModule: WebAssembly.Module | null = null;
  private readonly sessions = new Set<ActiveSession>();

  constructor(config: AudioPipelineConfig) {
    this.config = config;
    this.enabled = config.initialEnabled;
    this.attenuationDb = clampAttenuationDb(config.initialAttenuationDb);
  }

  isActive(): boolean {
    return this.sessions.size > 0;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const session of this.sessions) {
      session.workletNode.port.postMessage({ type: 'setEnabled', value: enabled });
    }
  }

  setAttenuationDb(attenuationDb: number): void {
    const clamped = clampAttenuationDb(attenuationDb);
    this.attenuationDb = clamped;
    for (const session of this.sessions) {
      session.workletNode.port.postMessage({ type: 'setAttenuationLimit', value: clamped });
    }
  }

  private async loadDfModule(): Promise<WebAssembly.Module> {
    if (this.cachedDfModule) {
      return this.cachedDfModule;
    }
    const response = await fetch(this.config.dfWasmUrl);
    if (!response.ok) {
      throw new Error(`Failed to load DeepFilterNet3 WASM (${response.status})`);
    }
    const bytes = await response.arrayBuffer();
    this.cachedDfModule = await WebAssembly.compile(bytes);
    return this.cachedDfModule;
  }

  private ensureContextResumed(context: AudioContext): () => void {
    const resumeIfNeeded = (): void => {
      if (context.state === 'suspended') {
        void context.resume();
      }
    };

    resumeIfNeeded();
    window.addEventListener('pointerdown', resumeIfNeeded, { passive: true });
    window.addEventListener('keydown', resumeIfNeeded, { passive: true });

    return (): void => {
      window.removeEventListener('pointerdown', resumeIfNeeded);
      window.removeEventListener('keydown', resumeIfNeeded);
    };
  }

  async processStream(rawStream: MediaStream): Promise<MediaStream> {
    const audioTracks = rawStream.getAudioTracks();
    if (audioTracks.length === 0) {
      return rawStream;
    }

    const context = new AudioContext({ sampleRate: TARGET_SAMPLE_RATE });
    const cleanupResume = this.ensureContextResumed(context);

    const [wasmModule] = await Promise.all([
      this.loadDfModule(),
      context.audioWorklet.addModule(this.config.dfWorkletUrl)
    ]);

    const sourceNode = context.createMediaStreamSource(rawStream);
    const workletNode = new AudioWorkletNode(context, 'deepfilternet-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
      processorOptions: {
        wasmModule,
        attenuationLimit: this.attenuationDb
      }
    });
    workletNode.port.postMessage({ type: 'setEnabled', value: this.enabled });

    const destinationNode = context.createMediaStreamDestination();
    sourceNode.connect(workletNode);
    workletNode.connect(destinationNode);

    const outputStream = new MediaStream();
    for (const track of rawStream.getVideoTracks()) {
      outputStream.addTrack(track);
    }

    const session: ActiveSession = {
      context,
      sourceNode,
      workletNode,
      destinationNode,
      cleanupListeners: () => undefined
    };

    const handleAutoShutoff = (): void => {
      void this.disposeSession(session);
    };

    for (const processedTrack of destinationNode.stream.getAudioTracks()) {
      const originalStop = processedTrack.stop.bind(processedTrack);
      processedTrack.stop = (): void => {
        originalStop();
        for (const rawAudioTrack of audioTracks) {
          rawAudioTrack.stop();
        }
        handleAutoShutoff();
      };
      outputStream.addTrack(processedTrack);
    }

    for (const rawAudioTrack of audioTracks) {
      rawAudioTrack.addEventListener('ended', handleAutoShutoff);
    }
    window.addEventListener('pagehide', handleAutoShutoff);

    session.cleanupListeners = (): void => {
      cleanupResume();
      for (const rawAudioTrack of audioTracks) {
        rawAudioTrack.removeEventListener('ended', handleAutoShutoff);
      }
      window.removeEventListener('pagehide', handleAutoShutoff);
    };

    this.sessions.add(session);
    return outputStream;
  }

  private async disposeSession(session: ActiveSession): Promise<void> {
    if (!this.sessions.has(session)) {
      return;
    }
    this.sessions.delete(session);
    session.cleanupListeners();

    session.workletNode.port.postMessage({ type: 'setEnabled', value: false });
    session.sourceNode.disconnect();
    session.workletNode.disconnect();
    session.destinationNode.disconnect();

    if (session.context.state !== 'closed') {
      await session.context.close();
    }
  }

  async dispose(): Promise<void> {
    const activeSessions = Array.from(this.sessions);
    await Promise.all(activeSessions.map((session) => this.disposeSession(session)));
  }
}
