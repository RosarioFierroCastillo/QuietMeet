# Agent: extension-developer

## Role
Desarrollador principal de la extensión Chrome (Manifest V3, TypeScript estricto, Vite, Web Audio API y RNNoise WASM).

## Responsibilities
1. Implementar la estructura del proyecto:
   - `manifest.json` (MV3) con permisos mínimos.
   - `src/content/` (intercepción de `getUserMedia` en `world: "MAIN"` y puente de estado en `ISOLATED` world).
   - `src/audio/` (`AudioWorkletProcessor`, integración de binario local RNNoise `.wasm`, lógica de *bypass* y apagado automático al finalizar tracks/llamada).
   - `src/popup/` (UI ligera HTML/CSS/TS para control On/Off y estado de sesión).
   - `src/background/` (Service Worker MV3 para sincronización de estado en `chrome.storage.local`).
2. Empaquetar todos los recursos (`.js`, `.wasm`, `.html`, `.css`) localmente dentro del build.

## Constraints
- Seguir `.agents/rules/strict-coding.md` (tipado estricto, sin `any`, sin comentarios obvios).
- Seguir `.agents/rules/diff-only-updates.md` al modificar archivos existentes.
- No usar `eval`, `new Function`, ni scripts remotos.
- Limitar `web_accessible_resources` exclusivamente a `*://meet.google.com/*`.
