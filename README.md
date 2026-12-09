# QuietMeet

Chrome Extension (Manifest V3) for 100% local real-time microphone noise reduction on Google Meet.

## Features
- **Free Engine:** RNNoise (WebAssembly, ~112 KB, ultra-low CPU).
- **Pro Engine (Simulated Unlock):** DeepFilterNet 3 (WebAssembly SIMD, 28 dB attenuation limit).
- **Auto-Shutoff:** Automatically releases `AudioContext` and `AudioWorklet` when leaving a call or closing Meet.
- **100% Local:** Audio never leaves the browser.

## Local Setup & Testing
```bash
npm install
npm run build
```

1. Open `chrome://extensions/` and enable **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Open `https://meet.google.com/` (disable Meet's built-in noise cancellation in Settings → Audio for A/B testing).
4. In the extension popup, click **Simulate Pro Checkout (Test)** or enter `PRO-TEST-2026` to switch between **RNNoise** and **DeepFilterNet 3**.

## Scripts
- `npm run build` — Type-check (`tsc --noEmit`) and bundle `dist/`.
- `npm run package` — Build and generate `.zip` for Chrome Web Store.
- `npm run lint` — Run ESLint.
- `npm test` — Run Vitest unit tests.
