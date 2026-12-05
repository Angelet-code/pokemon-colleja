# ADR-0030 — Web estática con el motor y el bot en el navegador

- **Estado**: aceptado (2026-12-05)
- **Fase**: [27](../fases/fase-27.md)

## Contexto

El usuario quiere la web pública en su dominio, abierta a cualquiera. Hoy todo pasa por un servidor Node local: un solo `storage/` sin usuarios, combates y bot en el servidor (el nivel 3 gasta ≈ 20–40 s de CPU por combate de dobles) y el banco con hasta 15 hilos. Un servidor público obligaría a cuentas, colas y límites de CPU, y a pagar por ella.

Una prueba (`tools/browser-spike/`) empaquetó el Showdown vendorizado, `engine` y el bot para un Web Worker: **mismas huellas** que en Node, 182 ms por decisión del nivel 3 en dobles y 0,86 MB con brotli.

## Decisión

1. **Todo se ejecuta en el navegador del visitante** y la web pública es **estática** (Cloudflare Pages). Los datos de cada visitante, en su navegador (IndexedDB), sin cuentas.
2. **Dos modos, la misma lógica.** La API y los combates viven en `@colleja/service`, apto para navegador: un router sin framework, repositorios como interfaz y la sala de combate. El servidor de Fastify lo usa con repositorios de ficheros (más el banco y «Actualizar meta», solo Node); el worker de la web estática, con IndexedDB. La web elige el transporte al compilar (`VITE_BACKEND`).
3. **`@colleja/showdown` tiene una entrada para navegador**, generada por `npm run setup` (esbuild). Sigue siendo el único paquete que toca `vendor/`. Cambian las reglas: `engine` deja de ser «solo Node» (sin `node:*`), y `apps/web` puede importar `engine` y `service` **solo desde su worker** (`src/backend/`).
4. El meta que ve la web estática es una instantánea **versionada** que se publica con la web (`apps/web/public/data/metagame.json`, escrita por `meta:update` y `meta:publish`).
5. **Copia de seguridad** en los dos modos (`/api/backup`): equipos, rivales, replays y PC de Bill en un JSON que se restaura con los mismos ids y fechas. Es la única copia del visitante fuera de su navegador y lleva lo de `storage/` a la web pública.
6. **Despliegue** desde la CI (job `deploy`, Cloudflare Pages) tras `check` y los E2E, que prueban también la web estática (proyecto `static` de Playwright).

## Alternativas descartadas

- **Servidor público** (VPS con el servidor actual): cuentas o datos separados por visitante, colas para el nivel 3, límites y coste mensual.
- **Combate en el servidor y bot en el navegador**: el bot necesita el combate entero (sandbox), así que se pagaría lo peor de las dos.
- **Solo la versión de navegador también en local**: el banco y «Actualizar meta» necesitan Node y `storage/`; el usuario prefirió mantenerlos.

## Consecuencias

- Los visitantes no comparten nada y no hay coste de CPU: escala sin límites.
- Quien abra las herramientas de desarrollador puede ver el equipo del bot. Para una herramienta de práctica, aceptado.
- Los sprites (© Nintendo/TPC) se sirven desde la web pública, cosa que en local no pasaba: proyecto no comercial con el aviso de marcas; sin sprites, la web sigue funcionando en texto.
- La primera visita descarga ≈ 1 MB comprimido de motor y datos (luego, de la caché).
- La API tiene dos transportes y hay que probar los dos: los tests del servidor prueban la lógica por HTTP y WebSocket, y los del servicio, sin red.
