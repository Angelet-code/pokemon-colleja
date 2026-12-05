# Guía: herramientas de práctica

Calculadora de daño, replays guardados y explicación de las jugadas del bot. Las decisiones de arquitectura están en [ADR-0008](../adr/0008-herramientas-de-practica.md); lo añadido en la fase 10 (abrir la calculadora desde un combate, críticos y efectos, renombrar replays y E2E), en el [brief de la fase 10](../fases/fase-10.md).

## Uso

Con `npm run dev`:

### Calculadora (`/calculadora`)

- **Atacante** y **defensor** se editan con la ficha del teambuilder (especie, objeto, habilidad, naturaleza, Stat Points, movimientos, set sugerido, importar/exportar). "Cargar de mis equipos" toma un Pokémon de tus equipos o rivales guardados. El buscador de especies ofrece también **las Megas**, cada una justo después de su especie («charizard» da Charizard, Mega-Charizard X y Mega-Charizard Y): elegir una pone la especie con su megapiedra y enciende «Mega» (`withMegaSpecies`); elegir la especie lo apaga.
- **Estado de cada uno**: megaevolucionado (el interruptor «Mega» equipa la megapiedra si no la lleva, y la ficha enseña la forma Mega solo con él activo), PS en %, estado alterado y cambios de características (−6 a +6).
- **Campo**: individuales o dobles (los ataques múltiples hacen el 75 %), clima, campo, pantallas del defensor y **efectos**: Gravedad, Zona Mágica y Zona Extraña; en dobles, también Refuerzo (el aliado del atacante) y Compiescolta (el aliado del defensor).
- **Crítico** (en la cabecera de «Daño»): todos los golpes son críticos.
- **Dos movimientos por Pokémon** (`CALC_MOVES`), para que las dos fichas tengan la misma altura. Un set con más (de tus equipos, del historial o de «Calcular» en un combate) se queda con sus dos primeros ataques, y los de estado van detrás (`withCalcMoves`, aplicado en el store a todo lo que entra).
- **Resultado**: el daño de los dos movimientos del atacante a la vez (rango en PS y en %, y "KO seguro", "62,5 % de KO de un golpe" o "2–3 golpes para KO", desde los PS actuales), **justo debajo de las fichas**, que acaban en los Stat Points (`SetEditor` con `statsLast`): lo que más se retoca queda pegado a la tabla. "Intercambiar" cambia los papeles.
- **Golpes** de los ataques múltiples cuyos golpes varían (`hitRange` de `@colleja/data`): de 1 a todos si cada golpe puede fallar (Proliferación 1–10, Triple Axel 1–3) y de 2 a 5 en los demás (Semilladora). Sin elegir, los de la calculadora: todos, o 3 de 2–5 (5 con Encadenado). Se guardan por movimiento en el atacante (`CalcSide.hits`) y van en `POST /api/calc` como `hits`; el servidor los ajusta al rango y los ignora en cualquier otro movimiento.
- Recuerda lo último que calculaste (en el navegador).
- **Historial** (botón en la cabecera): cada comparación que calculas se guarda sola en el navegador (`features/calc/calc-history.ts`, hasta 50). Una entrada por pareja atacante → defensor: retocar un set actualiza la suya y la sube arriba. La ventana es una lista de «X vs Y» con un buscador (cada palabra escrita es el principio del nombre de uno de los dos, sin acentos ni mayúsculas): un clic la abre en la calculadora; la papelera la borra.

### «Calcular» desde un combate

- Botón **«Calcular»** en el marcador del combate: abre la calculadora en **otra pestaña** con tu Pokémon activo atacando al del rival (en dobles, un menú con las parejas). El combate sigue igual en su pestaña.
- Lleva los PS (en %), el estado, los cambios de características y la Mega de los dos, y el campo: clima, campo, pantallas del rival, Gravedad y las zonas.
- **Sin información oculta**: con equipo cerrado, el rival lleva su set estándar más probable (el que supone el bot, `OpponentModel`) con lo ya revelado encima (objeto, habilidad, movimientos; sin objeto si lo perdió). Con equipo abierto, su set real.

### Datos y efecto de los movimientos (pantalla de combate)

- Cada botón de movimiento lleva su tipo, categoría, potencia, precisión, PP y efecto, y, por cada rival en el campo, la **eficacia** (×4, ×2, ×1, ×½, ×¼, «Inmune»), el **daño estimado** en % de sus PS y los golpes para KO (o la probabilidad de KO). El detalle va en el `title`. En dobles, el selector de objetivo lo repite para cada rival.
- Se calcula **como «Calcular»** (`features/battle/move-estimates.ts`: `calcFromBattle` + `POST /api/calc`), así que solo usa lo que ves. La eficacia sigue el **tipo final** que da la calculadora (`moveType`: Piel Feérica, Meteorobola, Voz Fluida…), y un ataque que no hace daño es una inmunidad por habilidad (la supuesta, con equipo cerrado).

### Replays (`/replays`)

- Al terminar un combate, **"Guardar replay"** lo añade a la lista (solo si lo pides). "Descargar" sigue bajando el JSON sin guardarlo.
- La lista muestra resultado, modo, dificultad, tipo de rival, turnos y los dos equipos; puedes verlo, **renombrarlo** (también desde el visor), descargarlo o borrarlo (con confirmación).
- **Visor** (`/replays/<id>`): avanza turno a turno (⏮ ◀ turno ▶ ⏭) con el campo, el log hasta ese momento y lo que valoró el bot en el turno recién jugado. "Todo" enseña los PS exactos y los equipos completos; "Como jugador", solo lo que viste en el combate.

Se guardan en `storage/replays/<id>.json` (no versionado):

```json
{
  "version": 1,
  "updatedAt": "2026-10-08T10:00:00.000Z",
  "replay": {
    "id": "…", "name": "Jugador contra Bot Táctico", "botLevel": 2, "opponentKind": "saved",
    "replay": { "version": 1, "mode": "singles", "seed": "…", "inputLog": [ … ], "log": [ … ], … },
    "playerLog": [ … ],
    "explanations": [ { "turn": 1, "kind": "moves", "method": "…", "options": [ … ] } ]
  }
}
```

### Pensamiento del bot (pantalla de combate)

- Pestaña **«Pensamiento del bot»** junto al registro (en móvil, «Bot» arriba). Al resolverse cada decisión aparece lo que valoró el bot: el método (qué mide la puntuación) y sus mejores opciones, con la elegida marcada. Puedes elegir cualquier decisión ya resuelta: «Antes del combate» (vista previa) o «Turno N».
- **Vista previa** (nivel 3, [ADR-0015](../adr/0015-vista-previa-del-nivel-3.md)): al empezar el turno 1, qué esperaba que trajeras y con quién empezaras (con su probabilidad), lo que más temía de tu equipo y qué eligió. Una ficha por cada Pokémon tuyo, del más peligroso al menos: rol (físico, especial, mixto o apoyo), velocidad según los sets que cree que llevas, movimientos de apoyo, probabilidad de que lo traigas y de que empieces con él y, frente a sus Pokémon, más rápidos y más lentos que él, quién lo tumba de un golpe o en dos y a quién tumba él. Debajo, lo que cree de tus seis sets. Con equipo cerrado solo salen sus Pokémon que ya has visto en el campo, sin los movimientos que no ha usado.
- **Por qué esa salida** (nivel 3, dobles, [ADR-0018](../adr/0018-parejas-de-salida-simuladas.md), [ADR-0019](../adr/0019-valoracion-aprendida-de-replays.md)):
  - **Por qué esperaba que salieras** con tu pareja más probable, en términos de partida: el plan que monta (Espacio Raro, Viento Afín, clima, potenciarse con apoyo) y a quién adelanta con él, a quién pueden tumbar y en qué turno, a quién presionan, Sorpresa, Señuelo y a quién dejarías atrás porque un líder suyo lo tumba de un golpe. Sale de jugar las salidas 2 contra 2 con la simulación del nivel 2.
  - **Por qué salió con la suya**: la razón real de la decisión (fase 17). De su grupo, son los que mejor rinden **uno a uno** contra tu equipo: a quién gana y a quién teme cada uno, y a quién deja atrás. Son los mismos duelos que ordenaron el grupo.
  - **Qué espera que pase** con su salida: lo que sale de jugarla 2 contra 2 (plan, KO, presión, Sorpresa…). No es el motivo: elegir la salida así perdía fuerza.
  - Con equipo cerrado, de su salida no se cuenta lo que necesite un movimiento que aún no ha usado ni los Pokémon que aún no has visto.
- **Tu equipo entero** (nivel 3, [ADR-0017](../adr/0017-arquetipos-en-la-vista-previa.md)): antes de lo demás, qué pinta tiene tu equipo para el bot. Su arquetipo (Espacio Raro, Viento Afín, lluvia, sol, arena, nieve o potenciarse con apoyo), quién lo pone y quién lo aprovecha («parece» si está bastante seguro, «podría ser» si no), y los que mejor encajan para ese plan con su pareja de salida. Con equipo abierto y en el replay, también la lectura del suyo; con equipo cerrado no, porque revelaría sus sets.
- **Nunca antes de tiempo**: la decisión del turno que estás jugando no se envía hasta que se resuelve.
- **Información oculta**: con equipo cerrado, las opciones con movimientos que aún no has visto (o Pokémon que no han salido) aparecen como "algo que aún no has visto", con su puntuación. Con equipo abierto se ve todo.
- Cada nivel valora a su manera: el aleatorio no valora nada, el agresivo usa el daño esperado de este turno y el táctico el balance de PS tras simular el intercambio (individuales) o unos turnos 2 contra 2 (dobles).
- **«Cómo lo pensó»** (nivel 3, al elegir movimientos): unas frases con su razonamiento. Qué esperaba que hicieras (tus respuestas contra las que jugó en la búsqueda, con su peso; en dobles, una línea por cada Pokémon tuyo), a cuáles dio más peso porque sueles anticiparte a lo obvio, que el resto lo descartó por verlo peor para ti y por qué eligió su jugada: la mejor contra lo que más esperaba o, si no, la que le cubría ante otra respuesta tuya. Son tus propias jugadas, así que no se censuran.

## Arquitectura

| Pieza | Qué hace |
|---|---|
| `@colleja/core` (`battle/explanation.ts`) | `DecisionExplanation` (con `expected`, tus respuestas que esperaba, y `versus` en cada opción, su valor contra cada una), `TurnExplanation`, `ExplainedAction`, `ExpectedReply`, `topOptions` y `redactExplanation` (oculta lo no revelado desde una perspectiva). `BattleAgent.explain?()` |
| `@colleja/bot` (`explain.ts`) | `describeAction` (de índices de la petición a ids legibles), `explanation`, `EXPLANATION_METHODS`. Cada nivel guarda lo que calculó y construye la explicación bajo demanda. `planDoubles` devuelve también las parejas evaluadas |
| `@colleja/protocol` | `calc.ts` (`CalcRequestSchema`, `CalcResponse`), `replays.ts` (`ReplayDataSchema`, `ReplayContentSchema`, `TurnExplanationSchema`, `ReplaySummary`). En `battle.ts`: `battle:save-replay` → `battle:replay-saved`, y `explanations` en `battle:update`/`battle:snapshot` |
| `packages/service` | `api/calc.ts`, `api/replays.ts` y, en `BattleRoom` (`battles/battle-room.ts`), las explicaciones por turno (resueltas y censuradas) y `saveReplay()` |
| `apps/server` | `replays/replay-repository.ts` (los replays en ficheros) |
| `apps/web` | `features/calc/` (`CalculatorPage`, `calc-store.ts`, `LoadSetDialog`, `from-battle.ts`), `features/replays/` (`ReplaysPage`, `ReplayViewerPage`, `RenameForm`, `replay-steps.ts`), `features/battle/components/BotExplanation.tsx` (con las frases puras de `explanation-story.ts`), `CalcButton.tsx` y el botón de guardar en `EndPanel` |
| `@colleja/bot/opponent-model` | Entrada aparte de `OpponentModel` para la web: el índice de `@colleja/bot` arrastra `@smogon/calc` y la web nunca lo importa (lo comprueba `apps/web/test/dependencies.test.ts`) |
| `tools/e2e` | Tests E2E con Playwright (`npm run e2e`) |

### API

| Petición | Respuesta |
|---|---|
| `POST /api/calc` `{ attacker, defender, move, crit?, field }` | `CalcResponse` (tiradas, mín./máx. en PS y %, probabilidad de KO, golpes para KO, precisión, tipo final del movimiento `moveType`). `field` admite `helpingHand` y `friendGuard` (solo dobles), `gravity`, `magicRoom` y `wonderRoom` |
| `GET /api/replays` | `{ replays: ReplaySummary[] }`, los más recientes primero |
| `GET /api/replays/:id` | `{ replay: SavedReplay, updatedAt }` |
| `PATCH /api/replays/:id` `{ name }` | `{ replay, updatedAt }` (400 si el nombre está vacío o pasa de 100 caracteres, 404 si no existe) |
| `DELETE /api/replays/:id` | 204 |
| WS `battle:save-replay` `{ battleId }` | `battle:replay-saved` `{ battleId, replayId }`, o `battle:error` de tipo `state` si el combate no ha terminado |

### Reglas

- La calculadora **no tiene otra fuente de verdad**: siempre `estimateDamage` (el test lo compara).
- **Una explicación nunca cambia una decisión**: no uses el generador aleatorio al construirla. El test `packages/bot/test/explain.test.ts` juega cada nivel con y sin explicaciones.
- **Nada de la explicación sale antes de resolverse su turno**, y con equipo cerrado siempre pasa por `redactExplanation`. Hay un test en `apps/server/test/tools.test.ts` como el de información oculta.
- Los tests del servidor guardan replays en una carpeta temporal (`tempReplaysDir()`).
- **«Calcular» solo usa lo que ves**: `calcFromBattle` parte de `BattleView` (perspectiva p1), tu equipo y el del rival solo con equipo abierto. Para suponer sets, `OpponentModel`, nunca otra lógica.
- Los efectos de un turno de la calculadora (Refuerzo, Compiescolta) van en `FieldState.boosts`; los combates no los rellenan.

## Tests E2E (Playwright)

`npm run e2e` compila la web y arranca el servidor de producción en el puerto 3101 (`E2E_PORT`) con `STORAGE_DIR` en una carpeta temporal, y juega en Chromium los flujos principales: importar un equipo y usarlo, un combate contra el nivel 0 (vista previa, un movimiento con su atajo, «Calcular», rendirse, guardar el replay), renombrar, ver y borrar el replay, y la calculadora con crítico y Refuerzo. La primera vez hace falta `npm run e2e:install` (descarga Chromium). No forma parte de `npm run check`; la CI lo ejecuta en un job aparte (`e2e`) y sube el informe si falla.

Los specs están en `tools/e2e/specs/`. Usa nombres accesibles (`getByRole`, `getByLabel`) y nada de esperas fijas.

## Tests relevantes

| Fichero | Qué cubre |
|---|---|
| `packages/bot/test/explain.test.ts` | Mismas decisiones con y sin explicaciones (niveles 0–3, los dos modos); la opción elegida coincide con la jugada; el nivel 3 dice qué esperaba de ti (probabilidades y `versus` alineados) |
| `apps/web/test/explanation-story.test.ts` | Frases de «Cómo lo pensó» en individuales y dobles |
| `packages/protocol/test/protocol.test.ts` | Ida y vuelta de la calculadora (con crítico y efectos), del replay guardado, de renombrar y de los mensajes nuevos |
| `packages/bot/test/calc.test.ts` | Crítico, Refuerzo y Compiescolta contra `@smogon/calc` directamente; la caché distingue el crítico |
| `apps/web/test/calc-from-battle.test.ts` | «Calcular»: lo visible del combate, el set supuesto con equipo cerrado y el real con equipo abierto, objeto perdido, campo y parejas en dobles |
| `apps/server/test/tools.test.ts` | `/api/calc` = `estimateDamage` (Mega, cambios, Reflejo, dobles, crítico, Refuerzo y Compiescolta solo en dobles, Zona Extraña), movimientos de estado y errores; explicaciones solo de turnos resueltos y sin movimientos no vistos (y completas con equipo abierto, rehechas al rebobinar); guardar, listar, leer, renombrar y borrar replays |
| `apps/web/test/tools.test.tsx` | Textos de la explicación, panel, store (explicaciones y replay guardado), `EndPanel`, pasos del visor y censura "como jugador", textos de KO, peticiones de la calculadora (crítico y efectos de dobles) y renombrar en la lista |
| `apps/web/test/calc-history.test.ts` | Historial de la calculadora: una entrada por pareja, límite, borrar y buscar |
| `tools/e2e/specs/*.spec.ts` | Flujos completos en el navegador (ver arriba) |
