import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RNNOISE_FRAME_SIZE, RnnoiseInstance } from './rnnoise-wasm';

function loadLocalWasm(): ArrayBuffer {
  const wasmPath = resolve(process.cwd(), 'public/rnnoise.wasm');
  const buf = readFileSync(wasmPath);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

describe('RnnoiseInstance', () => {
  it('instantiates local rnnoise.wasm and processes 480-sample frames', async () => {
    const instance = await RnnoiseInstance.create(loadLocalWasm());
    const input = new Float32Array(RNNOISE_FRAME_SIZE);
    const output = new Float32Array(RNNOISE_FRAME_SIZE);

    for (let i = 0; i < RNNOISE_FRAME_SIZE; i += 1) {
      input[i] = Math.sin((2 * Math.PI * 440 * i) / 48000) * 0.25;
    }

    const vad = instance.processFrame(input, output);
    expect(Number.isFinite(vad)).toBe(true);
    expect(vad).toBeGreaterThanOrEqual(0);
    expect(vad).toBeLessThanOrEqual(1);

    for (let i = 0; i < RNNOISE_FRAME_SIZE; i += 1) {
      expect(Number.isFinite(output[i])).toBe(true);
    }

    instance.destroy();
    const afterDestroy = instance.processFrame(input, output);
    expect(afterDestroy).toBe(0);
  });
});
