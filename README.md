# QuietMeet

Chrome Extension (Manifest V3) for 100% local real-time microphone noise reduction on Google Meet using **DeepFilterNet 3** (WebAssembly SIMD).

## Features
- **Single Engine:** DeepFilterNet 3 (`df_bg.wasm` + `df-worklet.js`, `MIT OR Apache-2.0`).
- **7-Day Free Trial:** Full access to the intensity slider (`10–60 dB`) for 7 days from install.
- **Free Tier (Post-Trial):** Capped at minimum intensity (`10 dB`); attempting to adjust prompts to upgrade to Pro.
- **Pro Tier (Simulated Unlock):** Unlocks full intensity slider (`10–60 dB`) permanently.
- **Auto-Shutoff:** Automatically releases `AudioContext` and `AudioWorklet` when leaving a call or closing Meet.

## Local Setup & Testing
```bash
npm install
npm run build
```

1. Open `chrome://extensions/` and enable **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Open `https://meet.google.com/` (disable Meet's built-in noise cancellation in Settings → Audio for A/B testing).
4. Use the popup test buttons to simulate **Trial Expiration**, **Pro Checkout (`PRO-TEST-2026`)**, or **Reset 7-Day Trial**.

## Scripts
- `npm run build` — Type-check (`tsc --noEmit`) and bundle `dist/`.
- `npm run package` — Build and generate `.zip` for Chrome Web Store.
- `npm run lint` — Run ESLint.
- `npm test` — Run Vitest unit tests.
