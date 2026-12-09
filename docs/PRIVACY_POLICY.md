# Privacy Policy — Meet Noise Reducer

**Last updated:** 2026-12-09

Meet Noise Reducer ("the Extension") processes microphone audio **100% locally** inside your browser on `https://meet.google.com/*`.

## Data Collection and Processing
- **Audio Data:** All noise reduction runs locally via Web Audio API (`AudioWorklet`) and WebAssembly (RNNoise). Audio is **never** recorded, stored, analyzed remotely, or transmitted to any external server.
- **Personal Information & Telemetry:** The Extension does **not** collect personal data, browsing history, analytics, or telemetry.
- **Local Preferences:** The Extension uses `chrome.storage.local` solely to remember your On/Off toggle preference on your device.

## Permissions Justification
- `storage`: Persists the user's local On/Off preference.
- `https://meet.google.com/*`: Restricts microphone stream processing exclusively to Google Meet tabs.

## Contact
For questions regarding this policy, contact the developer through the support link on the Chrome Web Store listing.
