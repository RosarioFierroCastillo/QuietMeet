import type { WorkletInboundMessage } from './noise-processor';
import type { NoiseEngine } from '../shared/types';

export interface AudioPipelineConfig {
  rnnoiseProcessorUrl: string;
  rnnoiseWasmUrl: string;
  dfWorkletUrl: string;
  dfWasmUrl: string;
  initialEnabled: boolean;
  initialEngine: NoiseEngine;
}

interface ActiveSession {
  context: AudioContext;
  sourceNode: MediaStreamAudioSourceNode;
  workletNode: AudioWorkletNode;
  engine: NoiseEngine;
  destinationNode: MediaStreamAudioDestinationNode;
  loadedWorklets: Set<string>;
  cleanupListeners: () => void;
}

const TARGET_SAMPLE_RATE = 48000;
const DEFAULT_DF_ATTENUATION_LIMIT_DB = 28;

export class AudioPipelineManager {
  private readonly config: AudioPipelineConfig;
  private enabled: boolean;
  private engine: NoiseEngine;
  private cachedRnnoiseBytes: ArrayBuffer | null = null;
  private cachedDfModule: WebAssembly.Module | null = null;
  private readonly sessions = new Set<ActiveSession>();

  constructor(config: AudioPipelineConfig) {
    this.config = config;
    this.enabled = config.initialEnabled;
    this.engine = config.initialEngine;
  }

  isActive(): boolean {
    return this.sessions.size > 0;
  }

  getEngine(): NoiseEngine {
    return this.engine;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const session of this.sessions) {
      this.postEnabledToNode(session.workletNode, session.engine, enabled);
    }
  }

  async setEngine(nextEngine: NoiseEngine): Promise<void> {
    this.engine = nextEngine;
    for (const session of this.sessions) {
      if (session.engine === nextEngine) {
        continue;
      }
      const nextNode = await this.createWorkletNode(
        session.context,
        nextEngine,
        session.loadedWorklets
      );

      session.sourceNode.disconnect();
      session.workletNode.disconnect();
      this.disposeWorkletNode(session.workletNode, session.engine);

      session.sourceNode.connect(nextNode);
      nextNode.connect(session.destinationNode);
      session.workletNode = nextNode;
      session.engine = nextEngine;
    }
  }

  private postEnabledToNode(node: AudioWorkletNode, engine: NoiseEngine, enabled: boolean): void {
    if (engine === 'rnnoise') {
      const msg: WorkletInboundMessage = { type: 'SET_ENABLED', enabled };
      node.port.postMessage(msg);
      return;
    }
    node.port.postMessage({ type: 'setEnabled', value: enabled });
  }

  private disposeWorkletNode(node: AudioWorkletNode, engine: NoiseEngine): void {
    if (engine === 'rnnoise') {
      const msg: WorkletInboundMessage = { type: 'DISPOSE' };
      node.port.postMessage(msg);
    } else {
      node.port.postMessage({ type: 'setEnabled', value: false });
    }
  }

  private async loadRnnoiseBytes(): Promise<ArrayBuffer> {
    if (this.cachedRnnoiseBytes) {
      return this.cachedRnnoiseBytes.slice(0);
    }
    const response = await fetch(this.config.rnnoiseWasmUrl);
    if (!response.ok) {
      throw new Error(`Failed to load RNNoise WASM (${response.status})`);
    }
    this.cachedRnnoiseBytes = await response.arrayBuffer();
    return this.cachedRnnoiseBytes.slice(0);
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

  private async ensureWorkletModule(
    context: AudioContext,
    url: string,
    loadedWorklets: Set<string>
  ): Promise<void> {
    if (loadedWorklets.has(url)) {
      return;
    }
    await context.audioWorklet.addModule(url);
    loadedWorklets.add(url);
  }

  private async createWorkletNode(
    context: AudioContext,
    engine: NoiseEngine,
    loadedWorklets: Set<string>
  ): Promise<AudioWorkletNode> {
    if (engine === 'deepfilternet3') {
      const [wasmModule] = await Promise.all([
        this.loadDfModule(),
        this.ensureWorkletModule(context, this.config.dfWorkletUrl, loadedWorklets)
      ]);
      const node = new AudioWorkletNode(context, 'deepfilternet-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        processorOptions: {
          wasmModule,
          attenuationLimit: DEFAULT_DF_ATTENUATION_LIMIT_DB
        }
      });
      this.postEnabledToNode(node, 'deepfilternet3', this.enabled);
      return node;
    }

    const [wasmBytes] = await Promise.all([
      this.loadRnnoiseBytes(),
      this.ensureWorkletModule(context, this.config.rnnoiseProcessorUrl, loadedWorklets)
    ]);
    const node = new AudioWorkletNode(context, 'noise-reducer-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1]
    });
    const initMsg: WorkletInboundMessage = { type: 'INIT_WASM', wasmBytes };
    node.port.postMessage(initMsg, [wasmBytes]);
    this.postEnabledToNode(node, 'rnnoise', this.enabled);
    return node;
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
    const loadedWorklets = new Set<string>();
    const cleanupResume = this.ensureContextResumed(context);

    const sourceNode = context.createMediaStreamSource(rawStream);
    const workletNode = await this.createWorkletNode(context, this.engine, loadedWorklets);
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
      engine: this.engine,
      destinationNode,
      loadedWorklets,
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
    session.loadedWorklets.clear();
    session.cleanupListeners();

    this.disposeWorkletNode(session.workletNode, session.engine);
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
