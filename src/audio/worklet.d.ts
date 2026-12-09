interface AudioWorkletProcessorImpl {
  readonly port: MessagePort;
  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>
  ): boolean;
}

declare const AudioWorkletProcessor: {
  prototype: AudioWorkletProcessorImpl;
  new (): AudioWorkletProcessorImpl;
};

declare function registerProcessor(
  name: string,
  processorCtor: new () => AudioWorkletProcessorImpl
): void;
