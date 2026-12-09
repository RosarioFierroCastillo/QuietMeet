import { RNNOISE_FRAME_SIZE, RnnoiseInstance } from './rnnoise-wasm';

export type WorkletInboundMessage =
  | { type: 'INIT_WASM'; wasmBytes: ArrayBuffer }
  | { type: 'SET_ENABLED'; enabled: boolean }
  | { type: 'DISPOSE' };

const RENDER_QUANTUM_SAMPLES = 128;
const QUEUE_CAPACITY = RNNOISE_FRAME_SIZE * 4;

class NoiseReducerProcessor extends AudioWorkletProcessor {
  private rnnoise: RnnoiseInstance | null = null;
  private enabled = true;
  private disposed = false;

  private readonly inputQueue = new Float32Array(QUEUE_CAPACITY);
  private inputQueueLength = 0;

  private readonly outputQueue = new Float32Array(QUEUE_CAPACITY);
  private outputQueueLength = 0;

  private readonly frameIn = new Float32Array(RNNOISE_FRAME_SIZE);
  private readonly frameOut = new Float32Array(RNNOISE_FRAME_SIZE);

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<WorkletInboundMessage>) => {
      void this.handleMessage(event.data);
    };
  }

  private async handleMessage(message: WorkletInboundMessage): Promise<void> {
    if (message.type === 'SET_ENABLED') {
      this.enabled = message.enabled;
      if (!this.enabled) {
        this.inputQueueLength = 0;
        this.outputQueueLength = 0;
      }
      return;
    }

    if (message.type === 'DISPOSE') {
      this.disposed = true;
      this.rnnoise?.destroy();
      this.rnnoise = null;
      return;
    }

    if (message.type === 'INIT_WASM') {
      this.rnnoise?.destroy();
      this.rnnoise = await RnnoiseInstance.create(message.wasmBytes);
    }
  }

  private copyBypass(inputChannels: Float32Array[], outputChannels: Float32Array[]): void {
    for (let ch = 0; ch < outputChannels.length; ch += 1) {
      const input = inputChannels[ch] ?? inputChannels[0];
      const output = outputChannels[ch];
      if (input && output) {
        output.set(input);
      }
    }
  }

  private processDenoised(input: Float32Array, outputChannels: Float32Array[]): void {
    const sampleCount = input.length;
    if (this.inputQueueLength + sampleCount <= QUEUE_CAPACITY) {
      this.inputQueue.set(input, this.inputQueueLength);
      this.inputQueueLength += sampleCount;
    }

    while (this.inputQueueLength >= RNNOISE_FRAME_SIZE && this.rnnoise) {
      this.frameIn.set(this.inputQueue.subarray(0, RNNOISE_FRAME_SIZE));
      this.inputQueue.copyWithin(0, RNNOISE_FRAME_SIZE, this.inputQueueLength);
      this.inputQueueLength -= RNNOISE_FRAME_SIZE;

      this.rnnoise.processFrame(this.frameIn, this.frameOut);

      if (this.outputQueueLength + RNNOISE_FRAME_SIZE <= QUEUE_CAPACITY) {
        this.outputQueue.set(this.frameOut, this.outputQueueLength);
        this.outputQueueLength += RNNOISE_FRAME_SIZE;
      }
    }

    const primaryOutput = outputChannels[0];
    if (!primaryOutput) {
      return;
    }

    if (this.outputQueueLength >= RENDER_QUANTUM_SAMPLES) {
      primaryOutput.set(this.outputQueue.subarray(0, RENDER_QUANTUM_SAMPLES));
      this.outputQueue.copyWithin(0, RENDER_QUANTUM_SAMPLES, this.outputQueueLength);
      this.outputQueueLength -= RENDER_QUANTUM_SAMPLES;
    } else {
      primaryOutput.fill(0);
    }

    for (let ch = 1; ch < outputChannels.length; ch += 1) {
      const channelOutput = outputChannels[ch];
      if (channelOutput) {
        channelOutput.set(primaryOutput);
      }
    }
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    if (this.disposed) {
      return false;
    }

    const inputChannels = inputs[0];
    const outputChannels = outputs[0];
    if (!inputChannels || !outputChannels) {
      return true;
    }

    const primaryInput = inputChannels[0];
    if (!primaryInput) {
      return true;
    }

    if (!this.enabled || !this.rnnoise) {
      this.copyBypass(inputChannels, outputChannels);
      return true;
    }

    this.processDenoised(primaryInput, outputChannels);
    return true;
  }
}

registerProcessor('noise-reducer-processor', NoiseReducerProcessor);
