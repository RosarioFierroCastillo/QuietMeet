# Project Progress — ReductorRuido

- **Fase actual:** Fase 4 completada — **MVP listo para pruebas en Google Meet y publicación**
- **Última actualización:** 2026-12-09

## Historial de Avances

### Fase 0 — Definición y Gobernanza (Completada)
- [x] Reglas base en `.agents/rules/`, agentes en `.agents/agents/` y tracking en `docs/`.

### Fase 1 — Setup MV3 + TypeScript (Completada)
- [x] Configuración estricta de TypeScript, Vite y ESLint + manifiesto MV3 restringido a `https://meet.google.com/*`.

### Fase 2 — Pipeline de Audio WASM (Completada)
- [x] Binario local `public/rnnoise.wasm` + `RnnoiseInstance` + `AudioWorklet` (`noise-processor.ts`) + `AudioPipelineManager` con auto-apagado.

### Fase 3 — Intercepción Meet y Popup (Completada)
- [x] Hook `navigator.mediaDevices.getUserMedia` en `src/content/main.ts` + sincronización en vivo vía `chrome.storage.onChanged` + Popup UI + build IIFE.

### Fase 4 — QA y Empaquetado (Completada)
- [x] Iconos PNG (`16x16`, `48x48`, `128x128`) generados en `public/icons/` y declarados en `public/manifest.json`.
- [x] Política de privacidad creada en `docs/PRIVACY_POLICY.md`.
- [x] Script `scripts/package.mjs` (`npm run package`) generando `reductor-ruido-meet-v0.1.0.zip`.
- [x] Verificación final: `npm run package` (build + zip), `npm run lint` (0 errores) y `npm test` (1/1 test pasando).
- [x] Auditoría `cws-policy-auditor`: **APROBADO** (listo para Chrome Web Store).

### Fase 5 — Modelo Único DeepFilterNet 3 + Prueba de 7 Días (Completada)
- [x] Eliminación completa de RNNoise (`@jitsi/rnnoise-wasm`, `rnnoise.wasm`, `noise-processor.ts`, `rnnoise-wasm.ts`).
- [x] `AudioPipelineManager` simplificado exclusivamente a **DeepFilterNet 3** (`df_bg.wasm` + `df-worklet.js`, licencia `MIT OR Apache-2.0`).
- [x] Modelo de prueba de 7 días (`src/licensing/license-service.ts`): `trial` (7 días, intensidad `10–60 dB`) -> `free` (expirado, intensidad topada en `10 dB`) -> `pro` (`PRO-TEST-2026`, intensidad libre).
- [x] Popup UI actualizado con días restantes, aviso de mejora a Pro al intentar mover el deslizante expirado y botones de prueba (`Simular Prueba Expirada`, `Simular Pago Pro`, `Reiniciar Prueba 7 Días`).
- [x] Verificación: `npm run package`, `npm run lint` (0 errores) y `npm test` (3/3 tests pasando).
### Fase 6 — Suite Unificada: QuietMeet + AudioRoute (`feat/audioroute-suite`) (Completada)
- [x] Rama alterna `feat/audioroute-suite` creada sin modificar `main`.
- [x] `public/manifest.json` actualizado con `activeTab`, `tabCapture`, `offscreen` y `offscreen.html` en `scripts/build.mjs`.
- [x] Motor AudioRoute DSP puro (`src/offscreen/session-manager.ts`, `src/offscreen/index.ts`): volumen por pestaña, mute, múltiples sesiones simultáneas, `setSinkId` y silencio seguro ante desconexión de hardware.
- [x] Gating Free / Trial 7d / Pro: volumen y mute disponibles en Gratis; `setSinkId` e intensidad >`10 dB` bloqueados al expirar la prueba.
- [x] Popup UI unificado con 2 pestañas (`Micrófono (Meet)` | `Audio por Pestaña`) y drawer colapsable de Plan/Licencia.
- [x] Verificación: `npm run package`, `npm run lint` (0 errores) y `npm test` (3/3 tests pasando).
- [x] Auditoría `cws-policy-auditor`: **APROBADO** (sin código remoto, audio 100% local, AudioRoute sin IA).
