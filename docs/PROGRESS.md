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

### Fase 5 — Motor Dual (Free RNNoise / Pro DeepFilterNet 3) + Simulación de Licencia (Completada)
- [x] Integración local de `@lofcz/deepfilternet-web` (`public/df_bg.wasm` + `public/df-worklet.js`, licencia `MIT OR Apache-2.0`).
- [x] Conmutación en vivo entre `rnnoise` y `deepfilternet3` en `AudioPipelineManager` sin cortar la llamada.
- [x] Servicio `src/licensing/license-service.ts` con validación simulada (`PRO-TEST-2026`) y gating Free/Pro en `src/background/index.ts`.
- [x] Popup UI actualizado con selector de motor, desbloqueo simulado de prueba y revocación a Free.
- [x] Verificación: `npm run package`, `npm run lint` (0 errores) y `npm test` (3/3 tests pasando).
- [x] Auditoría `cws-policy-auditor`: **APROBADO** (recursos DeepFilterNet3 empaquetados localmente, sin código remoto).
