export const RNNOISE_FRAME_SIZE = 480;
const PCM16_SCALE = 32767;

interface RnnoiseRawExports {
  c: WebAssembly.Memory;
  d: () => void;
  e: () => number;
  f: (modelPtr: number) => number;
  g: (bytes: number) => number;
  h: (statePtr: number) => void;
  i: (ptr: number) => void;
  j: (statePtr: number, outPtr: number, inPtr: number) => number;
}

export class RnnoiseInstance {
  private readonly exports: RnnoiseRawExports;
  private readonly statePtr: number;
  private readonly inPtr: number;
  private readonly outPtr: number;
  private destroyed = false;

  private constructor(exports: RnnoiseRawExports) {
    this.exports = exports;
    this.exports.d();
    this.exports.e();
    this.statePtr = this.exports.f(0);
    const frameByteLength = RNNOISE_FRAME_SIZE * Float32Array.BYTES_PER_ELEMENT;
    this.inPtr = this.exports.g(frameByteLength);
    this.outPtr = this.exports.g(frameByteLength);
  }

  static async create(wasmBytes: ArrayBuffer): Promise<RnnoiseInstance> {
    let memoryRef: WebAssembly.Memory | null = null;

    const emscriptenMemcpyBig = (dest: number, src: number, num: number): void => {
      if (!memoryRef) {
        return;
      }
      const heapU8 = new Uint8Array(memoryRef.buffer);
      heapU8.copyWithin(dest, src, src + num);
    };

    const emscriptenResizeHeap = (requestedSize: number): boolean => {
      if (!memoryRef) {
        return false;
      }
      const currentBytes = memoryRef.buffer.byteLength;
      if (requestedSize <= currentBytes) {
        return true;
      }
      const pagesNeeded = Math.ceil((requestedSize - currentBytes) / 65536);
      try {
        memoryRef.grow(pagesNeeded);
        return true;
      } catch {
        return false;
      }
    };

    const imports: WebAssembly.Imports = {
      a: {
        b: emscriptenMemcpyBig,
        a: emscriptenResizeHeap
      }
    };

    const instantiated = await WebAssembly.instantiate(wasmBytes, imports);
    const rawExports = instantiated.instance.exports as unknown as RnnoiseRawExports;
    memoryRef = rawExports.c;
    return new RnnoiseInstance(rawExports);
  }

  processFrame(inputFrame: Float32Array, outputFrame: Float32Array): number {
    if (this.destroyed) {
      outputFrame.set(inputFrame);
      return 0;
    }

    const heapF32 = new Float32Array(this.exports.c.buffer);
    const inOffset = this.inPtr >> 2;
    const outOffset = this.outPtr >> 2;

    for (let i = 0; i < RNNOISE_FRAME_SIZE; i += 1) {
      heapF32[inOffset + i] = (inputFrame[i] ?? 0) * PCM16_SCALE;
    }

    const vadProbability = this.exports.j(this.statePtr, this.outPtr, this.inPtr);
    const updatedHeapF32 = new Float32Array(this.exports.c.buffer);

    for (let i = 0; i < RNNOISE_FRAME_SIZE; i += 1) {
      outputFrame[i] = (updatedHeapF32[outOffset + i] ?? 0) / PCM16_SCALE;
    }

    return vadProbability;
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.exports.i(this.inPtr);
    this.exports.i(this.outPtr);
    this.exports.h(this.statePtr);
  }
}
