# Fase 27 — La web pública, sin servidor

> **Brief de la fase.** Escrito el 2026-12-05. El usuario quiere **subir la web a internet** con su dominio, abierta a cualquiera. Tras hablarlo decidió: los datos de cada visitante **en su navegador** (sin cuentas), el **banco fuera** de la versión pública y, después de una prueba que salió bien, **todo en el navegador** (motor y bot en un Web Worker) con alojamiento estático (Cloudflare Pages). En su PC, **dos modos con la misma lógica**: `npm run dev` sigue con el servidor, `storage/`, el banco y «Actualizar meta». La vista previa con las piezas de un combo pasa a la [fase 28](fase-28.md). Decisión de arquitectura en [ADR-0030](../adr/0030-web-estatica-con-motor-en-el-navegador.md).

## Objetivo

Una compilación estática de la web (`npm run build:static`) que se pueda servir desde cualquier alojamiento de ficheros: combates contra el bot (niveles 0–3), teambuilder, rivales, replays, calculadora, PC de Bill y el meta, todo sin servidor. Y su despliegue automático desde la CI.

## Punto de partida (verificado el 2026-12-05 con la prueba `tools/browser-spike/`)

- El Showdown vendorizado **se empaqueta para el navegador** con esbuild si: (1) sus `require` dinámicos (datos, formatos, textos) se responden desde una tabla de módulos estáticos; (2) `battle-stream` importa solo `Streams` y `Utils` de `lib` (el índice arrastra red, SQL y procesos); (3) `teams.js` no arrastra los generadores aleatorios de otros formatos; (4) `fs.readdirSync(mods)` devuelve **todos** los nombres de mod (los formatos comprueban que existen), aunque solo se incluyan los datos de `champions`; (5) **`keepNames`**: el serializador de estado escribe nombres de clase (`[Pokemon:p1a]`) y el sandbox del nivel 3 lo usa.
- **Mismas partidas**: 8 combates de dobles y 2 de individuales (nivel 3 contra 2) dieron las **mismas huellas** en el navegador y en Node.
- **Velocidad** del nivel 3 en el PC del usuario: 182 ms por decisión en dobles en el navegador (252 ms en Node con tsx). Arranque del worker ≈ 1 s.
- **Peso**: motor, datos y bot 7,4 MB minificado, **0,86 MB con brotli**. Lo mayor: learnsets de todas las generaciones (2,85 MB sin comprimir).
- `engine` solo usa de Node `createHash('sha256')` y `randomBytes` (`seed.ts`, `bot-battle.ts`). `core`, `data`, `bot`, `teamgen`, `narration` y `protocol` ya son aptos para navegador.
- El servidor: rutas REST en `apps/server/src/routes/`, repositorios de ficheros, `BattleManager`/`BattleRoom` y el WebSocket. La web habla con él por `lib/api.ts` y `lib/battle-socket.ts`.

## Diseño recomendado

1. **`@colleja/showdown` para el navegador.** `npm run setup` genera además `packages/showdown/dist/browser.js` (esbuild, ESM, no versionado) con las reglas de la prueba. El paquete expone una entrada `browser` (condición de `exports`) con los mismos nombres. Sigue siendo el único que toca `vendor/`.
2. **`engine` sin `node:*`.** SHA-256 propio (con test contra `node:crypto`) y `crypto.getRandomValues`. Mismas huellas.
3. **`@colleja/service`** (nuevo, apto para navegador): la API como un **router sin framework** (`handleApi(request) → response`), los repositorios como interfaz (con uno en memoria), `BattleManager`, `BattleRoom` y la conexión de un jugador (`BattleConnection`, lo que hoy hace el WebSocket). El servidor de Fastify delega en él; el banco y «Actualizar meta» se quedan en el servidor.
4. **La web elige el modo al compilar** (`VITE_BACKEND=server|browser`): `lib/api.ts` y `BattleSocket` tienen dos transportes. En `browser`, un worker (`src/backend/`) ejecuta `@colleja/service` con repositorios en **IndexedDB** y el meta publicado. Sin banco ni «Actualizar meta».
5. **El meta publicado**, versionado (hecho en `apps/web/public/data/metagame.json`): `meta:update` lo escribe; la web estática lo sirve como JSON. En «Rivales», el visitante ve el **top actual** (solo lectura) y **sus rivales**.
6. **Copia de seguridad**: exportar e importar todo lo guardado en un fichero (y llevar lo de `storage/` a la web pública).
7. **Despliegue**: `npm run build:static` (sprites incluidos, redirección SPA) y un job de la CI que publica en Cloudflare Pages en cada push a `main`.

## Tests

- `engine`: el SHA-256 propio igual que `node:crypto`; huellas sin cambios.
- `service`: el router con repositorios en memoria (equipos, rivales, replays, calculadora, colección, meta) y un combate entero por `BattleConnection`.
- `server`: sus tests de integración siguen en verde (prueban la misma lógica por HTTP y WebSocket).
- `web`: transportes (worker falso) y la regla de dependencias (`engine`/`service` solo dentro de `src/backend/`).
- E2E: un proyecto contra la compilación estática (combate y teambuilder).

## Criterios de «hecho»

- `npm run build:static` genera una web que funciona servida con un servidor de ficheros cualquiera: combate contra el nivel 3, equipos, rivales, replays, calculadora y PC de Bill guardados en el navegador.
- `npm run dev` funciona como antes (servidor, banco, «Actualizar meta»).
- `npm run check` y E2E en verde; CI en verde con el job de despliegue (si faltan los secretos de Cloudflare, el job se salta con un aviso).
- Docs: guía de despliegue, ADR-0030, AGENTS, PLAN, README y CHANGELOG. Brief de la fase 28 al día.

## Fuera de alcance

- Que el top de torneos se actualice solo (un job programado que ejecute `meta:update` y vuelva a publicar; la lista de torneos hoy es a mano): siguiente fase propuesta.
- Recortar los learnsets de otras generaciones del paquete.
- Cuentas de usuario y sincronizar entre dispositivos.
- El banco en la web pública.
