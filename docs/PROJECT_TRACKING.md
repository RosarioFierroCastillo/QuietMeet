# Project Tracking — ReductorRuido (Chrome Extension MVP)

## Objetivo del Proyecto
Extensión de Chrome (Manifest V3) de bajo consumo y cero fricción con antivirus corporativos para reducir ruido del micrófono en tiempo real en **Google Meet**, con procesamiento 100% local.

## Funcionalidades del MVP
1. **Intercepción de micrófono en Google Meet:** Envolver `navigator.mediaDevices.getUserMedia` en `meet.google.com`.
2. **Reducción de ruido local en tiempo real:** Pipeline `AudioWorklet` + **RNNoise (WASM)** sin envío de audio a servidores.
3. **Control On/Off (Popup):** Activar/desactivar el filtro y mostrar estado actual desde el icono de la extensión.
4. **Bypass inmediato:** Conmutar entre audio procesado y micrófono original sin cortar la llamada.
5. **Apagado automático fuera de llamada:** Liberar `AudioContext`, `AudioWorklet` y binario WASM automáticamente al terminar la llamada (`track.onended`), salir de la sala o cerrar la pestaña (`pagehide`).
6. **Persistencia local:** Guardar preferencia On/Off en `chrome.storage.local`.

## Stack Tecnológico
- **Plataforma:** Chrome Extension Manifest V3
- **Lenguaje / Build:** TypeScript (estricto) + Vite
- **Audio / DSP:** Web Audio API (`AudioContext`, `AudioWorkletNode`, `MediaStreamAudioDestinationNode`) + RNNoise (`.wasm`)
- **UI:** HTML5 + CSS3 + TypeScript vanilla
- **Calidad:** `tsc --noEmit`, ESLint, Vitest

## Fases del Proyecto

| Fase | Nombre | Descripción | Estado | Auditoría CWS |
| :--- | :--- | :--- | :--- | :--- |
| **Fase 0** | Definición y Gobernanza | Reglas del proyecto, agentes, tracking y alcance MVP | Completada | Aprobada (diseño) |
| **Fase 1** | Setup MV3 + TypeScript | Inicialización Vite/TS, `manifest.json` MV3, estructura base | Completada | Aprobada |
| **Fase 2** | Pipeline de Audio (WASM) | `AudioWorklet` + RNNoise WASM + *bypass* + auto-apagado | Completada | Aprobada |
| **Fase 3** | Intercepción Meet y Popup | `getUserMedia` wrapper (`world: "MAIN"`), mensajería, Popup UI y `storage` | Completada | Aprobada |
| **Fase 4** | QA y Empaquetado | Tests, iconos, privacidad, verificación final y `.zip` CWS | Completada | Aprobada |
| **Fase 5** | DeepFilterNet 3 + Prueba 7 Días | Modelo único DeepFilterNet 3, prueba de 7 días, tope `10 dB` en Gratis y desbloqueo Pro | Completada | Aprobada |
| **Fase 6** | Suite Unificada (+ AudioRoute) | Control de volumen/mute/salida por pestaña vía `tabCapture` + `offscreen` en `feat/audioroute-suite` | Completada | Aprobada |

## Checklist Continuo de Políticas (Chrome Web Store)
- [x] `manifest_version: 3`
- [x] Sin código remoto ni `eval()` / `new Function()` (RNNoise `.wasm` empaquetado localmente)
- [x] Permisos mínimos (`storage` únicamente si aplica; cero `<all_urls>`)
- [x] `content_scripts` y `web_accessible_resources` restringidos a `*://meet.google.com/*`
- [x] Single Purpose Policy cumplida (solo reducción de ruido en Google Meet)
- [x] Procesamiento 100% local verificado (sin llamadas de red con audio)
- [x] Borrador de Política de Privacidad listo para ficha de tienda (`docs/PRIVACY_POLICY.md`)
