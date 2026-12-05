# Pokemon Colleja Simulator — Plan del proyecto

> **Estado**: Fases 0 a 5 completadas (**MVP**: combate contra el bot en el navegador) · 2026-10-08
> **Objetivo**: practicar combates de **Pokémon Champions** (individuales y dobles) contra un bot, con equipos propios y rivales configurables, con la máxima fidelidad a las mecánicas del juego.

Documentación de soporte:

| Doc | Contenido |
|---|---|
| [research/01-pokemon-champions.md](research/01-pokemon-champions.md) | Reglas, roster, Stat Points, cambios de mecánicas de Champions (Reg M-C) |
| [research/02-mecanicas-combate.md](research/02-mecanicas-combate.md) | Referencia de mecánicas Gen 9 (stats, daño, orden de turno, estados, clima, dobles) |
| [research/03-stack-tecnico.md](research/03-stack-tecnico.md) | Motor, librerías, calculadora, bots existentes, fuentes de datos, sprites |
| [research/anexos/](research/anexos/) | Roster completo M-C (353 entradas) y lista de objetos (166) |
| [adr/0001-motor-de-combate.md](adr/0001-motor-de-combate.md) | Decisión: envolver el simulador de Showdown |
| [adr/0002-pipeline-de-datos.md](adr/0002-pipeline-de-datos.md) | Decisión: datos generados y versionados, español desde PokeAPI |
| [adr/0003-sesion-de-combate.md](adr/0003-sesion-de-combate.md) | Decisión: sesión síncrona sobre `Battle`, rebobinado por reconstrucción, agentes y vista en `core` |
| [adr/0004-bot-por-simulacion.md](adr/0004-bot-por-simulacion.md) | Decisión: el bot táctico valora cada opción simulando con daño esperado (no con bonificaciones heurísticas) |
| [adr/0005-servidor-web-y-narracion.md](adr/0005-servidor-web-y-narracion.md) | Decisión: estado del cliente con `BattleView` (no `@pkmn/client`), narración con las plantillas de Showdown, protocolo update/snapshot y solo la perspectiva p1 |
| [guias/datos.md](guias/datos.md) | Guía del pipeline de datos, sprites y overrides |
| [guias/combate.md](guias/combate.md) | Guía de combates: CLI, `BattleSession`, elecciones, rebobinado y replays |
| [guias/bot.md](guias/bot.md) | Guía de bots: niveles, cómo deciden, `teamgen`, arena y cómo mejorarlos |
| [guias/web.md](guias/web.md) | Guía del servidor y la web: uso, arquitectura, mensajes, reglas y cómo añadir una pantalla |
| [fases/](fases/) | **Briefs de traspaso** de cada fase pendiente: objetivo, diseño, hechos verificados, criterios de "hecho". Empieza por [fases/fase-6.md](fases/fase-6.md) |

---

## 1. Hallazgos que cambian el planteamiento

1. **Champions no tiene IVs ni EVs.** Usa **Stat Points**: 66 en total y 32 como máximo por stat, con IV fijo a 31 y nivel 50. El teambuilder reparte SP. El cálculo de stats se diseña como estrategia por formato para poder añadir más adelante un modo "clásico" con IV/EV.
2. **Pokémon Showdown ya implementa Champions** (mod `champions`, Reg M-C, con fixes semanales, MIT). Reescribir el motor costaría meses o años y sería menos fiel. **Recomendación: envolverlo** ([ADR-0001](adr/0001-motor-de-combate.md)).
3. **Hay Mega Evolución y no hay Tera.** Cambios propios de Champions: parálisis al 12,5 %, sueño de 1–2 turnos, congelación de 3 turnos como máximo, PP fijos y movimientos y habilidades rebalanceados.
4. **Formatos**: individuales con vista previa de 6 y elección de 3; dobles con vista previa de 6 y elección de 4. Rigen las cláusulas de especie y de objeto.
5. **Existe tooling listo para Champions**:
   - `@smogon/calc` (calculadora con soporte Champions), útil para el bot y para un panel de cálculo.
   - Sets "estándar" de random battle de Champions en el repo de Showdown (342 especies).
6. **Fuentes**: los datos y los sprites se obtienen de repos de GitHub (raw o git), que es reproducible. Una VPN que el usuario usa a veces bloquea otros dominios (Smogon, PokeAPI…).

---

## 2. Alcance

### 2.1 Objetivos de la v1 (MVP)

- Crear, editar, importar y exportar **equipos propios** con validación de legalidad Champions.
- Combatir en **individuales y dobles** contra un **bot por reglas**, con varios niveles de dificultad.
- Rival con **equipo aleatorio** generado a partir de sets estándar; ese equipo se puede **editar y guardar** como preset de rival.
- Todas las mecánicas de Champions: stats, objetos, habilidades, estados, climas, campos, Megas, objetivos en dobles… Las aporta el motor.
- Interfaz en **español**.

### 2.2 Fuera de la v1 (posibles ampliaciones)

- Bot con búsqueda (lookahead o MCTS) o aprendizaje.
- Multijugador entre personas (online o local).
- Versión estática/móvil (sim en el navegador).
- Modo clásico Gen 9 (IV/EV + Tera).
- Equipos rivales sacados de estadísticas de uso reales.

---

## 3. Arquitectura

### 3.1 Principios

1. **Dominio propio, motor detrás de una interfaz.** Solo `packages/engine` conoce Showdown. El resto habla con nuestros tipos (`PokemonSet`, `Team`, `BattleConfig`, `Choice`…).
2. **Datos generados, no copiados a mano.** Un pipeline extrae snapshots JSON versionados del commit fijado de Showdown y deja una capa de *overrides* editable (sets propios, nombres).
3. **Determinismo.** Todo combate tiene semilla y registro de entradas. Así podemos reproducirlo, rebobinarlo, testearlo y guardarlo como replay.
4. **Información oculta respetada.** El bot solo ve lo que vería un jugador (stream de p2). Nunca accede al estado omnisciente.
5. **Capas con dependencias en una sola dirección**: `apps → packages`, y `core` no depende de nada del proyecto.

### 3.2 Estructura del monorepo

```
pokemon-colleja-simulator/
├─ apps/
│  ├─ web/                 # ✅ React + Vite: inicio, combate (con animaciones: ADR-0020), teambuilder, rivales, banco, calculadora, replays y galería de animaciones (sistema de diseño: ADR-0009). Con `build:static`, la web pública: la lógica en un worker (`src/backend/`) e IndexedDB (ADR-0030)
│  └─ server/              # ✅ Node + Fastify + WebSocket: `@colleja/service` con lo guardado en ficheros, más el banco y «Actualizar meta»
├─ packages/
│  ├─ showdown/            # ✅ Puente único y tipado hacia vendor/pokemon-showdown (Node y, con la condición `browser`, un paquete de esbuild para el navegador: ADR-0030)
│  ├─ core/                # ✅ Dominio puro: tipos, stats (SP), import/export, elecciones, vista del combate, agentes
│  ├─ data/                # ✅ JSON generados + i18n (es/en) + sets estándar + overrides (apto para navegador)
│  ├─ engine/              # ✅ BattleSession sobre Battle de Showdown: validación, perspectivas, rebobinado, replays, sandbox (forks sin información oculta) y combate entre bots
│  ├─ bench/               # ✅ Banco de pruebas de equipos: hilos de trabajo, parada temprana, reparto adaptativo, A/B en pares y rivales con peso (Node-only, ADR-0013)
│  ├─ metagame/            # ✅ El meta del ladder como rivales: estadísticas de Smogon (sets), replays (equipos de seis y su frecuencia), instantánea en storage/metagame con los sets probables de cada especie para el bot (Node-only, ADR-0022 y ADR-0024)
│  ├─ bot/                 # ✅ Bots: aleatorio, agresivo (daño esperado), táctico (simulación) y experto (búsqueda con el sandbox, cadena de equipo completo, deducción de sets y estilo del rival), con @smogon/calc; el experto también predice tu vista previa, lee los equipos enteros (arquetipos) y explica las salidas simulándolas 2 contra 2; `learning/`: factores de partida y valoración aprendida de replays, que el experto usa en dobles y con la que explica lo que decidió
│  ├─ teamgen/             # ✅ Generador de equipos aleatorios legales a partir de sets estándar
│  ├─ narration/           # ✅ Log del combate en español/inglés con las plantillas de Showdown (web y CLI)
│  ├─ protocol/            # ✅ Esquemas zod de los mensajes cliente↔servidor (compartidos)
│  └─ service/             # ✅ La API (router sin framework), los repositorios como interfaz y las salas de combate: la usan el servidor y el worker de la web estática (apto para navegador, ADR-0030)
├─ tools/
│  ├─ setup/               # ✅ Prepara el submódulo de Showdown (deps + build + tipos), idempotente
│  ├─ smoke/               # ✅ Combates headless deterministas entre bots aleatorios
│  ├─ data-pipeline/       # ✅ Genera packages/data desde Showdown + PokeAPI y descarga sprites
│  ├─ arena/               # ✅ Torneos bot contra bot con equipos aleatorios o tus rivales (`npm run arena`: % de victorias, tiempos, fallos) y velocidad con huellas de decisiones (`npm run arena:perf`)
│  ├─ ladder/              # ✅ Replays públicos de dobles (`npm run ladder:fetch`), posiciones con sus factores, entrenamiento y prueba de la valoración aprendida
│  ├─ metagame/            # ✅ `npm run meta:update`: actualiza la instantánea del meta y la publica para la web estática (`meta:publish`)
│  ├─ bench/               # ✅ Banco de pruebas en terminal (`npm run bench`, criba con `--screen`) y matriz de daño (`npm run bench:calc`)
│  ├─ cli/                 # ✅ Combate en terminal contra el bot (`npm run play`)
│  ├─ dev/                 # ✅ `npm run dev`: servidor + Vite a la vez
│  └─ e2e/                 # ✅ Tests E2E con Playwright (`npm run e2e`, fuera del check; job propio en la CI): proyectos `chromium` (servidor) y `static` (web estática)
├─ vendor/
│  └─ pokemon-showdown/    # Submódulo git fijado a un commit concreto
├─ datasets/               # Replays descargados y sus posiciones (no versionados; `npm run ladder:*`)
├─ storage/                # Datos del usuario: equipos ✅ (teams/), rivales ✅ (opponents/), replays ✅ (replays/), bancos ✅ (bench/), PC de Bill ✅ (collection/) y el meta ✅ (metagame/), JSON legibles
├─ docs/                   # Plan, investigación, ADRs, guías
└─ assets/                 # Sprites descargados (no versionados, no se redistribuyen)
```

### 3.3 Dependencias entre módulos

```mermaid
graph LR
  web[apps/web] --> protocol
  web --> core
  web --> data
  web --> narration
  web -.->|opponent-model| bot
  narration --> core
  narration --> data
  protocol --> core
  web -.->|solo el worker| service[packages/service]
  server[apps/server] --> protocol
  server --> service
  service --> engine
  service --> bot
  service --> teamgen
  service --> protocol
  server --> engine
  server --> bot
  server --> teamgen
  server --> core
  server --> bench[packages/bench]
  bench --> engine
  bench --> bot
  bench --> core
  server --> metagame[packages/metagame]
  metagame --> engine
  metagame --> bot
  metagame --> teamgen
  metagame --> protocol
  core --> data
  engine --> core
  engine --> data
  engine --> bridge[packages/showdown]
  bridge -.-> vendor[(vendor/pokemon-showdown)]
  bot --> core
  bot --> data
  bot -.-> calc[(@smogon/calc)]
  teamgen --> core
  teamgen --> data
  pipeline[tools/data-pipeline] --> bridge
  pipeline --> data
  smoke[tools/smoke] --> bridge
  cli[tools/cli] --> engine
  cli --> bot
  cli --> teamgen
  cli --> core
  cli --> narration
  arena[tools/arena] --> engine
  arena --> bot
  arena --> teamgen
  benchcli[tools/bench] --> bench
  benchcli --> protocol
  benchcli --> metagame
  ladder[tools/ladder] --> metagame
  metacli[tools/metagame] --> metagame
```

**Regla dura:** solo `packages/showdown` accede a `vendor/`. Showdown se compila como CommonJS y el puente lo carga con `createRequire`, junto con sus `.d.ts`. Es Node-only: nunca se importa desde `apps/web`, que solo usa paquetes aptos para navegador (`core`, `data`, `protocol`, `narration` y, de `bot`, solo la entrada `@colleja/bot/opponent-model`, sin la calculadora; lo comprueban unos tests).

### 3.4 Flujo de un combate

```mermaid
sequenceDiagram
  participant UI as Web (React)
  participant S as Server
  participant E as ShowdownEngine
  participant B as Bot (p2)
  UI->>S: battle:start {modo, equipo (texto Showdown), rival, nivel, opciones}
  S->>E: BattleSession.create (valida los equipos)
  S-->>UI: battle:started
  B->>E: elección p2 (vista previa), con su AgentContext
  S-->>UI: battle:update {líneas p1, petición p1, status}
  UI->>S: battle:choose {Choice tipada}
  S->>E: elección p1
  B->>E: elección p2 (decideFor)
  E-->>S: líneas del turno
  S-->>UI: battle:update (la UI reconstruye el campo con BattleView y narra con @colleja/narration)
  Note over S,E: Cada entrada se guarda en el log → rebobinar = recrear desde la semilla y reaplicar entradas (battle:snapshot)
```

### 3.5 Modelo de dominio (borrador)

> **Implementado en la fase 3** con algunos cambios: `BattleHandle` es `BattleSession` (síncrona, sobre `Battle`), `BattleConfig` lleva los dos jugadores en `players`, y la interfaz de los jugadores (`BattleAgent`) vive en `core`. La API real está en la [guía de combates](guias/combate.md) y el porqué en [ADR-0003](adr/0003-sesion-de-combate.md).

```ts
type StatId = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
type StatTable = Record<StatId, number>;

interface PokemonSet {
  species: SpeciesId;          // id de Showdown, p. ej. 'garchomp'
  nickname?: string;
  item?: ItemId;
  ability: AbilityId;
  nature: NatureId;
  statPoints: StatTable;       // Champions: ≤32 por stat, ≤66 en total
  moves: MoveId[];             // 1–4
  gender?: 'M' | 'F';
  shiny?: boolean;
}

interface Team {
  id: string;
  name: string;
  ruleset: RulesetId;          // p. ej. 'champions-regmc'
  members: PokemonSet[];       // 6
  notes?: string;
}

interface BattleConfig {
  mode: 'singles' | 'doubles';
  ruleset: RulesetId;          // se traduce a un formatid de Showdown en el adaptador
  player: Team;
  opponent: { team: Team; bot: BotLevel };
  seed?: string;
  options: { teamPreview: boolean; openTeamSheets: boolean; timer: TimerConfig | null };
}

interface BattleEngine {
  create(config: BattleConfig): BattleHandle;
}

interface BattleHandle {
  readonly id: string;
  onEvent(listener: (e: BattleEvent) => void): Unsubscribe;
  choose(side: SideId, choice: Choice): void;
  rewindTo(turn: number): void;
  exportReplay(): ReplayData;
  dispose(): void;
}
```

Mapeo de reglas a formatos de Showdown, centralizado en el adaptador:

| `mode` + `ruleset` | formatid |
|---|---|
| singles + champions-regmc | `gen9championsbssregmd` (Reg M-D) |
| doubles + champions-regmc | `gen9championsvgc2026regmd` (Reg M-D) |

Los ajustes de práctica (sin vista previa, equipo abierto…) se aplicaban en principio como reglas personalizadas del formato. **Verificado al cerrar la fase 2:** la sintaxis `@@@` funciona, pero el motor sigue pidiendo elegir equipo mientras exista `pickedTeamSize`. Por eso "sin vista previa" se resuelve respondiendo automáticamente con el orden por defecto. Detalles en [fases/fase-3.md](fases/fase-3.md).

El adaptador **valida siempre** los dos equipos con `TeamValidator` antes de crear el combate. `BattleStream` no valida, y es el validador quien aplica `Adjust Level Down = 50` y la legalidad de Champions (comprobado en la fase 1).

### 3.6 Protocolo cliente ↔ servidor

> **Implementado en la fase 5** ([guía de la web](guias/web.md), [ADR-0005](adr/0005-servidor-web-y-narracion.md)).

- **REST** (fase 5): `GET /api/meta` (versión de datos, commit de Showdown y niveles del bot), `POST /api/teams/validate`, `POST /api/teams/random`.
- **REST** (fase 6, [guía](guias/teambuilder.md)): CRUD de equipos guardados en `/api/teams` (`GET`, `POST`, `POST /import`, `GET/PUT/DELETE /:id`).
- **REST** (fase 7, [guía](guias/rivales.md)): el mismo CRUD para los rivales guardados en `/api/opponents`.
- **REST** (fase 8, [guía](guias/herramientas.md)): `POST /api/calc` y los replays guardados en `/api/replays` (`GET`, `GET/DELETE /:id`).
- **WebSocket** (`/ws`):
  - Cliente → servidor: `battle:start` (con el equipo en texto o el `teamId` de uno guardado, y el rival aleatorio, pegado o guardado con su `opponentId`), `battle:choose` (`Choice` tipada), `battle:undo`, `battle:rewind`, `battle:forfeit`, `battle:export`, `battle:save-replay` y `battle:resume`.
  - Servidor → cliente: `battle:started`, `battle:update` (líneas nuevas de **p1**, petición actual y estado), `battle:snapshot` (log completo, tras rebobinar o reconectar), `battle:replay` (solo al terminar), `battle:replay-saved` y `battle:error`. `battle:update`/`battle:snapshot` llevan las explicaciones del bot de los turnos ya resueltos.
- Todos los mensajes se validan con esquemas **zod** compartidos (`packages/protocol`).

### 3.7 Persistencia

- `storage/teams/*.json` ✅ (fase 6), `storage/opponents/*.json` ✅ (fase 7), `storage/replays/*.json` ✅ (fase 8, solo los que el usuario guarda) y `storage/bench/*.json` ✅ (fase 12, cada banco terminado o cancelado, con los equipos tal como estaban), todos legibles y editables a mano. Cada equipo y cada rival incluye también su export de Showdown.
- Acceso a través de interfaces `TeamRepository` ✅, `OpponentRepository` ✅, `ReplayRepository` ✅ y `BenchRepository` ✅, todas sobre el repositorio genérico `FileJsonRepository` (un fichero por elemento, escritura atómica, ids seguros: [ADR-0006](adr/0006-equipos-guardados-y-teambuilder.md), [ADR-0007](adr/0007-rivales-guardados.md)). La implementación inicial usa el sistema de archivos y puede pasar a SQLite si el proyecto crece.
- En la web pública, lo mismo en **IndexedDB** del navegador de cada visitante (`IndexedDbRepository`, misma interfaz y mismos esquemas), con copia de seguridad en un fichero (`/api/backup`, [ADR-0030](adr/0030-web-estatica-con-motor-en-el-navegador.md)).
- Un rival guardado es un equipo más su dificultad (`botLevel`); las opciones de práctica no se guardan con él.
- Un equipo guardado puede ser un **borrador ilegal**: la legalidad se informa siempre y solo se exige para combatir.

---

## 4. Stack tecnológico

| Área | Elección | Motivo |
|---|---|---|
| Lenguaje | TypeScript (strict), ESM | Tipado del dominio y el mismo lenguaje que Showdown |
| Runtime | Node 24 (ya instalado) | Showdown master requiere Node ≥ 22.18 |
| Monorepo | npm workspaces | Sin herramientas extra. Los paquetes internos se consumen como fuente TS |
| Motor | Showdown vendorizado (submódulo + `node build`) | Champions al día (Reg M-C) |
| Estado del combate en cliente | `BattleView` de `core` + `@colleja/narration` (port de `BattleTextParser` de Showdown) | `@pkmn/client` lleva datos de Escarlata/Púrpura, no de Champions ([ADR-0005](adr/0005-servidor-web-y-narracion.md)) |
| Calculadora | `@smogon/calc` (Gen 0 = Champions) | Bot y panel de cálculo |
| Servidor | Fastify + `@fastify/websocket` + zod | Ligero, tipado y validado |
| UI | React 19 + Vite 8 + Zustand + React Router + Tailwind CSS 4 | Estándar, rápido de iterar |
| Tests | Vitest (unidad e integración), Testing Library + happy-dom (componentes) y Playwright (E2E, más adelante) | Rápidos y nativos de Vite |
| Lint/formato | Biome | Una sola herramienta, rápida |
| Sprites | Repo PokeAPI/sprites (`versions/generation-ix/champions/`) descargado a `assets/` | Showdown sprites está bloqueado en esta red. No se redistribuye |
| Nombres en español | CSV de PokeAPI (GitHub) → `packages/data/i18n/es.json` | Showdown solo tiene inglés |

---

## 5. Pipeline de datos (`npm run data:build`) ✅

> Implementado en la fase 2. El detalle operativo, las reglas y las cifras reales están en [guias/datos.md](guias/datos.md) y la decisión en [ADR-0002](adr/0002-pipeline-de-datos.md). Lo que sigue es el diseño original.

1. Lee el dex de Showdown con el mod `champions` del commit fijado.
2. Exporta a `packages/data/generated/`:
   - `species.json`: especies legales, formas, Megas, tipos, stats base, habilidades.
   - `moves.json`, `abilities.json`, `items.json`, `natures.json`, `learnsets.json`.
   - `formats.json`: reglas y cláusulas de cada modo.
   - `standard-sets.json`, generado desde `data/random-battles/champions/sets.json` y `doubles-sets.json`.
   - `meta.json`: SHA de Showdown, fecha y recuentos.
3. Cruza los nombres con PokeAPI y genera `i18n/es.json` y `i18n/en.json`.
4. Aplica los **overrides** de `packages/data/overrides/` (sets propios, correcciones de nombres). Es la capa donde se editarán los "sets estándar" más adelante.
5. Los tests del snapshot comprueban los recuentos (231 especies, 81–82 Megas, 166 objetos) y algunos valores concretos.

**Actualizar a una nueva regulación** = mover el submódulo → `data:build` → revisar el diff → tests → entrada en el CHANGELOG.

---

## 6. Bot

Cada nivel implementa `BattleAgent` (de `@colleja/core`): recibe un `AgentContext` (petición, log de su perspectiva, su equipo y, con equipo abierto, el del rival) y devuelve una `Choice`, también en la vista previa. El bot solo ve su perspectiva; `BattleView` reconstruye el campo a partir del log.

| Nivel | Nombre | Comportamiento |
|---|---|---|
| 0 | Aleatorio ✅ | Elección legal al azar (`RandomAgent`, port tipado de `RandomPlayerAI`). Sirve de base y para tests |
| 1 | Agresivo ✅ | Maximiza el daño esperado con `@smogon/calc`. Prioriza los KOs y usa prioridad cuando le asegura el KO. Supone el set rival a partir de los sets estándar y lo que ya se ha revelado |
| 2 | Táctico ✅ | Valora cada opción **simulando sus consecuencias** con daño esperado ([ADR-0004](adr/0004-bot-por-simulacion.md)): duelos en individuales y turnos 2 contra 2 en dobles. Así cubre cambios cuando el matchup es malo, Protección, Sorpresa, momento de la Mega, Viento Afín y Espacio Raro, concentrar ataques, no golpear al aliado con ataques en área y movimientos de estado con valor. Gana al nivel 1 un 61 % (individuales) y un 67 % (dobles) |
| 3 | Experto ✅ (por defecto) | El nivel 2 más **un turno por adelantado con el simulador real**: el motor le da forks de la posición sin información oculta (`AgentContext.sandbox`) y juega cada opción contra las respuestas probables del rival bajo varias suposiciones de sus sets ([ADR-0010](adr/0010-bot-experto-con-sandbox.md)). Gana al nivel 2 un 61,8 % (individuales) y un 78,6 % (dobles), en 0,3–0,4 s por decisión |

- **Vista previa**: el nivel 1 puntúa cada enfrentamiento (daño hecho y recibido, velocidad); el 2 elige el grupo que mejor cubre a cada especie rival según duelos simulados.
- **Información oculta**: los bots no conocen los sets rivales con equipo cerrado (decisión de producto). Suponen los sets estándar compatibles con lo revelado, del más ofensivo al menos.
- **Arena** (`tools/arena`, `npm run arena`): torneos bot contra bot con N combates. Mide el porcentaje de victorias y detecta elecciones inválidas o cuelgues. Detalle en [guias/bot.md](guias/bot.md).
- **Modo explicación** ✅ (fase 8, [ADR-0008](adr/0008-herramientas-de-practica.md)): cada nivel explica su última decisión (`explain()`), sin cambiarla; el jugador la ve tras resolverse el turno, sin lo que aún no ha visto.

---

## 7. Pantallas de la UI

1. **Inicio** ✅ (fase 5; equipo guardado en la fase 6; rival guardado en la fase 7): elegir modo (individuales/dobles), tu equipo (guardado o pegado) y el rival (aleatorio, preset o equipo pegado), y la dificultad.
2. **Teambuilder** ✅ (fase 6, [guía](guias/teambuilder.md)):
   - Lista de equipos (usar en combate, duplicar, borrar, importar).
   - Editor de cada Pokémon: buscador de especies, habilidad, objeto (con Item Clause), naturaleza, **SP con stats en vivo** (y los de la Mega), movimientos filtrados por learnset, set sugerido y validación en vivo junto a cada campo.
   - Importar y exportar texto de Showdown (equipo o Pokémon).
3. **Rivales** ✅ (fase 7, [guía](guias/rivales.md)): generar un equipo aleatorio, copiarlo de tus equipos, importarlo o crearlo, editarlo con el editor del teambuilder y guardarlo con su dificultad.
4. **Combate** ✅ (fase 5):
   - Vista previa (6 → 3/4).
   - Campo con sprites, barras de PS (exactos los propios, % los del rival) y estado.
   - Panel de clima, campo, pantallas y peligros.
   - Selector de movimiento, objetivo (dobles) y Mega.
   - Log en español con las plantillas de mensajes de Showdown (`data/text/es`) y nuestra narración (`@colleja/narration`). Las que faltan en español están en `packages/data/overrides/battle-text.es.json` ✅ (fase 5).
   - Sprites: renders de Champions. Donde falte el icono, el render reducido (ver `assets/sprites/manifest.json`).
5. **Herramientas** ✅ (fase 8, [guía](guias/herramientas.md)): calculadora de daño, replays guardados con visor turno a turno y explicación del bot en cada turno. Deshacer, rebobinar a un turno, descargar el replay y ver el equipo rival completo (equipo abierto) ya estaban en la pantalla de combate.

---

## 8. Hoja de ruta

Tamaños orientativos: S (pocas sesiones) · M · L.

| Fase | Tamaño | Entregable | Hecho cuando… |
|---|---|---|---|
| **0. Investigación y plan** | — | Esta documentación | ✅ |
| **1. Cimientos** ✅ | S | `git init`, monorepo, TS/Biome/Vitest, submódulo de Showdown fijado y compilado, CLAUDE.md del proyecto | ✅ `npm run smoke`: 22 combates (fixtures VGC/BSS + aleatorios) sin errores. 14 tests, deterministas por semilla |
| **2. Datos** ✅ | M | Pipeline de datos, i18n ES, sets estándar, overrides, script de descarga de sprites | ✅ Datos deterministas: 231 especies, 82 Megas, 166 objetos y unos 950 sets validados. Test de consistencia con el motor |
| **3. Dominio + motor** ✅ | M | `core` (stats SP, import/export, validación, elecciones, vista) y `engine` (sesión, semillas, rebobinar, replays). Bot nivel 0. CLI para jugar en terminal | ✅ `npm run play` en individuales y dobles. Mismo log con misma semilla y entradas, rebobinado y stats = motor (tests). 101 tests |
| **4. Bot** ✅ | M | Niveles 1–2, elección en vista previa, `teamgen`, arena | ✅ El nivel 2 gana el 93,6 % (individuales) y el 91,8 % (dobles) de 500 combates al nivel 0, sin elecciones inválidas. 130 tests |
| **5. Servidor + UI de combate** ✅ | L | `protocol`, `narration`, servidor Fastify + WS, app React con inicio y pantalla de combate (individuales y dobles), equipo pegado, deshacer, rebobinar, rendirse y replay | ✅ Combate completo en el navegador en ambos modos (`npm run dev`), log en español con las plantillas de Showdown y sin información oculta (test). 197 tests |
| **6. Teambuilder** ✅ | L | Editor completo con SP, validación en vivo, import/export y persistencia (`storage/teams/`), equipo guardado en el inicio | ✅ Equipo de 6 creado desde cero en el navegador, guardado, intacto tras reiniciar y usado en combate en ambos modos. 231 tests |
| **7. Rivales editables** ✅ | S–M | Generar, editar y guardar rivales (`storage/opponents/`) con su dificultad; elegirlos en el inicio | ✅ Rival aleatorio generado, editado, guardado, intacto tras reiniciar y jugado en ambos modos con exactamente su equipo y su nivel. 247 tests |
| **8. Herramientas de práctica** ✅ | M | Calculadora de daño (servidor), replays guardados con visor y explicación del bot en cada turno | ✅ Daño igual al del bot, replay visto turno a turno tras reiniciar y explicación solo de turnos resueltos y sin información oculta (tests). 270 tests |
| **9. Bot nivel 3** ✅ | M | Sandbox en el motor (forks sin información oculta), nivel 3 "Experto" por defecto y el bot pensando mientras el jugador elige ([brief](fases/fase-9.md)) | ✅ Gana al nivel 2 el 61,8 % (602 combates, individuales) y el 78,6 % (308, dobles), sin elecciones inválidas y en ≈ 1 s como mucho por decisión. 285 tests |
| **10. Pulido de herramientas y nivel 3** ✅ | M | «Calcular» desde el combate, críticos y efectos en la calculadora, replays renombrables, E2E con Playwright y el nivel 3 con la cadena de equipo completo ([brief](fases/fase-10.md), [ADR-0011](adr/0011-nivel-3-con-equipo-completo.md)) | ✅ Herramientas con tests y E2E en la CI. Nivel 3 contra el 2: 65,8 % en individuales en la semilla de validación (≈ 64,4 % en 1800 combates; objetivo 65 % rozado, cerrado así por decisión del usuario) y 81,3 % en dobles, ≈ 0,5 s por decisión. 296 tests + 5 E2E |
| **11. El nivel 3 predice al rival** ✅ | M | Deducción de los sets del rival por el daño y la velocidad observados, adaptación a su estilo y «Lo que cree de tu equipo» en la explicación ([brief](fases/fase-11.md), [ADR-0012](adr/0012-deduccion-de-sets-y-estilo-del-rival.md)) | ✅ Nivel 3 contra el 2: 67,1 % en individuales (2387 combates, dos semillas; objetivo 67 %) y 80,8 % en dobles, ≈ 0,4–0,6 s por decisión. 310 tests + 5 E2E |
| **12. Banco de pruebas de equipos** ✅ | M | El bot juega tu equipo guardado contra tus rivales guardados en hilos de trabajo, con parada temprana, reparto adaptativo, A/B en pares, criba con el nivel 2 y matriz de daño; pantalla «Banco» con historial ([brief](fases/fase-12.md), [ADR-0013](adr/0013-banco-de-pruebas-con-hilos.md)) | ✅ 5 rivales × 20 combates con el nivel 3 en 152 s; A/B v1 contra v2 (20 rivales, nivel 3, ± 5) da v1 mejor (−4,2 ± 4,9) en ≈ 14 min (objetivo 5 min no alcanzado: aceptado y documentado el flujo rápido); la criba del nivel 2 elige las mismas dos variantes que el nivel 3. 343 tests + 6 E2E |
| **13. Nivel 3 más rápido** ✅ | S | Cachés de daño idénticas, poda sucesiva de opciones en la búsqueda y `npm run arena:perf` con huellas de decisiones ([brief](fases/fase-13.md), [ADR-0014](adr/0014-nivel-3-mas-rapido-con-poda.md)) | ✅ ≈ 2× más rápido (140 / 188 ms por decisión en un hilo) con la misma fuerza contra el nivel 2 (64,8 / 79,9 % en 1 200 combates por modo); la A/B v1 contra v2 del banco baja de 874 s a 416 s (objetivo ≤ 7 min). 359 tests + 6 E2E |
| **14. El nivel 3 piensa en la vista previa** ✅ | M | Predice qué traerás y con quién empezarás, elige contra eso (individuales) y lo enseña en la pestaña «Pensamiento del bot»: roles, velocidades, quién tumba a quién, amenazas, plan y lo que cree de tus sets ([brief](fases/fase-14.md), [ADR-0015](adr/0015-vista-previa-del-nivel-3.md)) | ✅ Nivel 3 contra el 2 en individuales: 62,5 → 66,2 % (mismas semillas, 1 204 combates por variante); en dobles, la elección del nivel 2 (las variantes con predicción perdían). Explicación sin información oculta (test) |
| **15. El nivel 3 lee el equipo entero** ✅ | S–M | Arquetipos de cada equipo (Espacio Raro, Viento Afín, climas, potenciarse con apoyo), el grupo que encaja y la pareja de salida, en «Pensamiento del bot»; en dobles, los duelos de cada grupo con su control de velocidad; arena con tus rivales (`--teams rivales`) ([brief](fases/fase-15.md), [ADR-0017](adr/0017-arquetipos-en-la-vista-previa.md)) | ✅ Nivel 3 contra el 2 en dobles: con tus rivales 76,9 → 78,6 %, con aleatorios 80,1 → 79,2 % (ruido), 1 800 combates por variante y conjunto. La lectura del bot no se ve con equipo cerrado (test) |
| **16. Por qué esa salida** ✅ | M | Parejas de salida simuladas 2 contra 2 (`DoublesSim` con alineaciones y traza) para predecir tu salida y explicar por qué esperaba la tuya y eligió la suya, con razones de partida ([brief](fases/fase-16.md), [ADR-0018](adr/0018-parejas-de-salida-simuladas.md)) | ✅ Elegir la salida así perdía 2–3 puntos con tus rivales (8 variantes, mismas semillas): solo explica, con decisiones idénticas a la fase 15. Razones sin información oculta (test) |
| **18. Animaciones de combate** ✅ | M | Línea de tiempo desde el protocolo de p1, catálogo de plantillas para los 511 movimientos (firmas para los más usados), partículas en canvas con la luz del tipo, rótulo del movimiento, ajuste ×1 · ×2 · No, saltar, replays animados y galería `/animaciones` ([brief](fases/fase-18.md), [ADR-0020](adr/0020-animaciones-de-combate.md)) | ✅ Se ve quién actúa primero y qué usa cada uno; turno de individuales ≈ 1,5 s y de dobles ≈ 2,5–3 s a ×1, 60 fps sin tareas largas; sin dependencias nuevas. 437 tests + 8 E2E |
| **17. Medir bien y aprender a valorar** ✅ | L | Modo de medida 4 contra 4 en espejo (`arena --fixed`), replays de dobles de Champions convertidos en posiciones (`npm run ladder:*`), modelo por factores de partida (sin especies) y la prueba de si predice al ganador mejor que la valoración actual; la salida del bot explica su razón real ([brief](fases/fase-17.md), [ADR-0019](adr/0019-valoracion-aprendida-de-replays.md)) | ✅ 4 999 partidas: log-loss 0,566 frente a 0,619 del balance de PS (acierto 68,4 frente a 63,7 %), calibrado. Referencia en espejo del nivel 3 contra el 2: 81,0 % (dobles) y 64,2 % (individuales). Factores sin especies (test) |
| **19. El nivel 3 valora con lo aprendido** ✅ | M–L | La valoración aprendida en las hojas de la búsqueda (posición exacta del bot), medida en espejo con variantes (`arena --a-settings`), y explicaciones comprobadas en «Pensamiento del bot» ([brief](fases/fase-19.md), [ADR-0021](adr/0021-valoracion-aprendida-en-la-busqueda.md)) | ✅ Dobles: 81,1 / 81,0 → 83,0 / 83,8 % contra el nivel 2 (dos tandas de 1 200 combates en espejo, ≈ +2,4 puntos), 163 ms por decisión. Una razón solo se enseña si quitarla cambia la jugada (test). Más replays no mejoran el modelo (curva plana desde ≈ 1 000 partidas). 468 tests + 8 E2E |
| **20. El meta** ✅ | M | Sección «Meta» de rivales de solo lectura (equipos y sets del ladder: Smogon a 1760 + replays, con su peso) que se actualiza con un botón o `npm run meta:update`, y banco «Contra el meta» pesado por frecuencia ([brief](fases/fase-20.md), [ADR-0022](adr/0022-meta-del-ladder-como-rivales.md)) | ✅ Septiembre de 2026: 24 arquetipos de dobles que cubren el 68 % de 4 000 equipos de replays y 24 equipos de individuales, todos legales. Con pesos iguales el banco da lo mismo que antes (test). Contra el meta, tres equipos del usuario bajan entre 7 y 14 puntos frente a sus rivales guardados. 506 tests + 9 E2E |
| **21. La salida con lo aprendido** ✅ | M | Factores de la salida, posiciones de salida de replays, prueba barata y arena con grupo fijo y salida elegida por el bot (`--fixed-group`) ([brief](fases/fase-21.md), [ADR-0023](adr/0023-la-salida-no-se-aprende.md)) | ✅ Parada en la prueba barata: nada predice al ganador en el turno 1 (log-loss 0,6930 frente a 0,6931) y, para el bot, elegir la salida vale ≈ 1,5 puntos (nivel 3 con salida al azar contra nivel 3: 48,4 % ± 2,4). El usuario decidió no cambiar la salida y medir desde ahora nivel 3 contra nivel 3 |
| **22. Sets del meta para predecir al rival** ✅ | M | El modelo del rival supone los sets del meta (Smogon), con su probabilidad, en lugar de los estándar; prueba barata con replays y medida nivel 3 contra nivel 3 ([brief](fases/fase-22.md), [ADR-0024](adr/0024-sets-del-meta-para-predecir-al-rival.md)) | ✅ Prueba barata: el objeto supuesto acierta un 78,6 % (antes 34,5 %) y los movimientos un 81,7 % (antes 62,2 %). Nivel 3 con el meta contra el de antes: 59,5 / 59,3 % con equipos del meta, 55,1 % con los rivales guardados y 46,6 % con aleatorios de sets estándar. Activado siempre que haya meta (decisión del usuario). 538 tests + 9 E2E |
| **23. Qué trae el rival** ✅ | M | Predecir qué Pokémon trae el rival en la vista previa con lo que se trae en el ladder, tras medir su techo ([brief](fases/fase-23.md), [ADR-0025](adr/0025-que-trae-el-rival-no-importa.md)) | ✅ Parada en el techo: el nivel 3 que sabe qué trajo el rival gana 51,1 y 49,7 % al de hoy (dos tandas). La prueba barata acierta los 2 de atrás tras la salida un 61,7 % (uniforme 51,7 %), pero no sirve al bot. El bot no cambia (decisión del usuario) |
| **24. Movimientos de estado del nivel 2** ✅ | M | Que el nivel 2 (y el 3) entienda los movimientos de estado que se juegan: Intercambio con Intimidación, Bromista, Última Palabra, Vasta Guardia, climas… ([brief](fases/fase-24.md), [ADR-0026](adr/0026-movimientos-de-estado-del-nivel-2.md)) | ✅ Empate con el nivel 3 de antes con equipos del meta (49,2 y 50,2 %) y 51,8 % con los equipos de Intercambio del usuario; el bot ya usa Intercambio. Activado (decisión del usuario) |
| **25. Cuánto falta en los sets del rival** ✅ | M | Techo de conocer los sets exactos del rival frente a los del meta y, si lo hay, mejorar la deducción ([brief](fases/fase-25.md), [ADR-0027](adr/0027-techo-de-los-sets-del-rival.md)) | ✅ Parada en el techo: ≈ 0 con equipos del meta (51,2 y 49,7 %) y ≈ +5 con los rivales guardados (55,3 %); la deducción no cambia (decisión del usuario) |
| **26. Golpes críticos** ✅ | S | Que el nivel 2 (y el 3) cuente la probabilidad de crítico (índice del movimiento, Puerro, Periscopio, Afortunado, Foco Energía, Dragoaliento) y juegue Foco Energía y Dragoaliento ([brief](fases/fase-26.md), [ADR-0028](adr/0028-golpes-criticos.md)) | ✅ Empate con el nivel 3 de antes (50,7 y 49,8 % con el meta, 49,8 % con equipos de críticos, 50,7 % en individuales): modelo más fiel sin coste. Activado (decisión del usuario) |
| **27. La web pública, sin servidor** ✅ | M | La web en internet: motor, bot y API en un Web Worker, lo guardado en el navegador, compilación estática y despliegue en Cloudflare Pages; en local, el servidor de siempre con la misma lógica ([brief](fases/fase-27.md), [ADR-0030](adr/0030-web-estatica-con-motor-en-el-navegador.md), [guía](guias/despliegue.md)) | ✅ Mismas huellas en el navegador y en Node; nivel 3 ≈ 180 ms por decisión; ≈ 0,9 MB con brotli |
| **28. La vista previa trae juntas las piezas de un combo** ⏭️ | M | Que el nivel 3 en dobles traiga juntos a los Pokémon de un combo (Intercambio con doble Intimidación…) valorando grupos con las parejas simuladas ([brief](fases/fase-28.md)) | — |
| **Futuro** | — | Modo clásico IV/EV/Tera, PWA/móvil, PvP, elegir 4 de 6 (medir antes su techo) | — |

**MVP = fases 1–5** ✅. Con la fase 6 ✅ los equipos se crean y guardan en el navegador, y con la 7 ✅ también los rivales: la experiencia que pediste está completa. Con la 8 ✅ llegan las herramientas para aprender de cada combate, con la 9 ✅ un rival más fuerte con la 10 ✅ se pulen las herramientas y el rival mira los dos equipos enteros, con la 11 ✅ el rival deduce tus sets y se adapta a tu estilo, con la 12 ✅ el banco de pruebas mide tu equipo contra tus rivales con la 13 ✅ el nivel 3 piensa el doble de rápido, con la 14 ✅ piensa ya en la vista previa y te lo enseña con la 15 ✅ lee los equipos enteros (Espacio Raro, Viento Afín, climas…) y con la 16 ✅ te dice por qué esperaba tu salida y por qué eligió la suya. Con la 17 ✅ cambia de método y aprende a valorar posiciones con partidas reales de Champions, y con la 19 ✅ el nivel 3 juega con esa valoración y te dice qué decidió cada jugada. Con la 20 ✅ los rivales del meta se actualizan solos y el banco mide tu equipo contra el meta real. Con la 21 ✅ se comprobó que la salida no se aprende de replays y apenas importa para el bot, y con la 22 ✅ el bot supone los sets que se juegan en el ladder y gana ≈ 5–9 puntos al de antes. Con la 23 ✅ se midió que saber qué trae el rival tampoco le sirve, y con la 24 ✅ el bot entiende los movimientos de estado que se juegan (Intercambio, Intimidación, Bromista…) y sabe jugar equipos de combos. Con la 25 ✅ se midió que, contra el meta, conocer los sets del rival tampoco le sirve. Con la 26 ✅ el bot cuenta los golpes críticos (Puerro, Periscopio, Foco Energía, Dragoaliento…) y el banco valora bien los equipos que viven de ellos. Con la 27 ✅ la web se puede publicar en internet sin servidor: todo corre en el navegador de cada visitante. Lo siguiente: que la vista previa traiga juntas las piezas de un combo ([fase 28](fases/fase-28.md)).

---

## 9. Estrategia de testing

| Capa | Qué se testea |
|---|---|
| `core` | Cálculo de stats con SP frente a valores conocidos de Showdown y de la calculadora. Ida y vuelta de import/export. Reglas de formato |
| `data` | Recuentos y legalidad del snapshot. Muestras puntuales (stats base, cambios de movimientos de Champions) |
| `engine` | Determinismo por semilla. Logs de referencia de combates guionizados. Rebobinado correcto. Traducción de elecciones (objetivos en dobles, Mega) |
| `bot` | Fuzzing: cientos de combates bot contra bot en el check (miles a mano) sin elecciones inválidas ni cuelgues. Calculadora contrastada con el motor. Escenarios guionizados. Porcentaje de victorias por nivel con el arena |
| `server` / `web` | Esquemas del protocolo. Repositorios de equipos, rivales y replays en carpetas temporales y CRUD por HTTP. Calculadora contra `estimateDamage`. Explicaciones del bot sin información oculta. Componentes críticos (selector de objetivo, editor de SP, buscador de movimientos). **E2E con Playwright** (`npm run e2e`): importar un equipo, combatir, «Calcular», guardar, renombrar y borrar el replay, calculadora |

Las mecánicas en sí **no se re-testean**: son responsabilidad del motor (Showdown tiene 359 ficheros de test propios). Solo se comprueba nuestra integración con él.

---

## 10. Convenciones

- **Código en inglés** (identificadores, comentarios técnicos). **Docs y UI en español.**
- TypeScript `strict`, sin `any` y con exports con nombre. Ficheros en `kebab-case`, tipos en `PascalCase`.
- Una responsabilidad por módulo. Lógica pura en `core`/`bot`/`teamgen`; los efectos (red, disco, procesos) van en `apps/*` y en los adaptadores.
- **ADR** (`docs/adr/NNNN-titulo.md`) para cada decisión de arquitectura relevante.
- **CHANGELOG.md** con cada fase y cada actualización de datos o regulación.
- Commits con *Conventional Commits* (`feat(bot): …`, `fix(engine): …`, `chore(data): bump showdown to <sha>`).

---

## 11. Riesgos

| Riesgo | Mitigación |
|---|---|
| Cambios de API o protocolo de Showdown al actualizar el commit | Adaptador único, tests de integración y actualizaciones deliberadas |
| ~~`@pkmn/client` sin datos de Champions~~ | **Resuelto en la fase 5**: la web usa `BattleView` de `core` y la narración propia con las plantillas de Showdown ([ADR-0005](adr/0005-servidor-web-y-narracion.md)) |
| El bundle de la web lleva todos los datos (≈1,73 MB con el teambuilder, los rivales, las herramientas y las animaciones, ≈390 KB con gzip; la calculadora corre en el servidor) | Aceptable en local. Si crece más, cargar learnsets y sets estándar bajo demanda (`import()` dinámico) |
| Los combates viven en memoria: se pierden si se reinicia el servidor | Aceptado para uso local. La reconexión funciona mientras el servidor siga vivo; persistir sesiones si hiciera falta (el replay ya permite reconstruirlas) |
| La sesión usa la API interna de `Battle` (`choose`, `setPlayer`, `sendUpdates`, `inputLog`) | Aislada en `engine/src/session.ts` y cubierta por tests de determinismo, rebobinado y perspectivas ([ADR-0003](adr/0003-sesion-de-combate.md)) |
| El bot adivina los sets rivales con los sets estándar: contra equipos humanos poco comunes puede equivocarse | Filtra por lo revelado. El nivel 3 pondera los sets por el daño y la velocidad observados y, si ninguno cuadra, prueba variantes de reparto ([ADR-0012](adr/0012-deduccion-de-sets-y-estilo-del-rival.md)). Con equipo abierto juega con los sets reales |
| La predicción de tu vista previa es un modelo de cobertura: no sabe cómo eliges tú | Mezclada con un reparto uniforme (`pickUniform`) para no fiarse de más. Aprender de tu historial queda propuesto ([fase 16](fases/fase-16.md)) |
| La lectura de arquetipos es heurística (listas de movimientos y umbrales de velocidad) y la pareja de salida aún sale de duelos 1 contra 1 | Solo decide el control de velocidad dentro de los duelos, medido con tus rivales ([ADR-0017](adr/0017-arquetipos-en-la-vista-previa.md)). Simular las salidas 2 contra 2 perdía fuerza: solo explica ([ADR-0018](adr/0018-parejas-de-salida-simuladas.md)). Las reglas a mano tocan techo: desde la [fase 19](fases/fase-19.md) el nivel 3 valora con lo aprendido de replays en dobles ([ADR-0021](adr/0021-valoracion-aprendida-en-la-busqueda.md)); la salida apenas importa para el bot (≈ 1,5 puntos, [ADR-0023](adr/0023-la-salida-no-se-aprende.md)), ni saber qué trae el rival (≈ 0, [ADR-0025](adr/0025-que-trae-el-rival-no-importa.md)) |
| La valoración aprendida es lineal, con 20 factores, y está saturada con ≈ 1 000 partidas; las razones aún no nombran Pokémon | Mejorarla con factores nuevos justificados por la prueba barata (`FEATURES_VERSION`) o con autojuego, no con más replays. Cada cambio se mide en espejo con dos tandas ([ADR-0021](adr/0021-valoracion-aprendida-en-la-busqueda.md)) |
| El meta es el del ladder de Showdown (no el del juego), con un set por equipo (y 6 sets probables por especie para el bot); en individuales los equipos se construyen por compañeros y sus pesos son aproximados | Corte 1760 (los mejores del ladder) y equipos reales de replays en dobles. Las instantáneas se guardan por mes y el banco compara solo con la misma. Si aparecen replays de BSS con rating alto, se usan sin cambios (`MIN_SAMPLES`) ([ADR-0022](adr/0022-meta-del-ladder-como-rivales.md)) |
| El nivel 2 (que elige qué estudia el nivel 3) solo entiende los movimientos de estado de sus tablas: Mofa, Truco, Canto Mortal, Sustituto… siguen valiendo 0, y el rival en los turnos de seguimiento solo ataca | Un test obliga a que cada movimiento de estado de los sets estándar esté modelado o en `UNMODELLED_STATUS_MOVES` con su motivo ([ADR-0026](adr/0026-movimientos-de-estado-del-nivel-2.md)); se añaden cuando un equipo los necesite, midiendo nivel 3 contra nivel 3 |
| Dos bots pueden cambiar de Pokémon en bucle (combates sin fin en el arena) | El nivel 3 penaliza los cambios repetidos ([ADR-0011](adr/0011-nivel-3-con-equipo-completo.md)). Un humano siempre puede romper el bucle |
| El nivel 3 piensa de forma síncrona (≈ 0,15–0,5 s): mientras, el servidor no atiende otros mensajes | Piensa después de enviar el turno al jugador, así que coincide con su tiempo de decisión. El banco ya juega en hilos de trabajo ([ADR-0013](adr/0013-banco-de-pruebas-con-hilos.md)); el combate humano podría moverse igual si molestara |
| El nivel 3 es caro para el banco (≈ 0,5 s por decisión en dobles con 15 hilos): una A/B con ± 5 contra 20 rivales tarda ≈ 7 min y la CPU va al 100 % | Pares, reparto de Neyman y parada temprana (≈ 3× menos combates); criba con el nivel 2 y márgenes de ± 10; poda sucesiva en la búsqueda ([ADR-0014](adr/0014-nivel-3-mas-rapido-con-poda.md)). Un banco a la vez. Lo que queda es el simulador de Showdown: bajarlo exigiría tocar `vendor/` o simular menos |
| El sandbox usa la serialización interna de Showdown (`toJSON`/`fromJSON`) y borra campos del estado por nombre | Aislado en `engine/src/sandbox.ts` y cubierto por tests (incluido uno de invariancia frente a lo oculto). Revisarlo al actualizar Showdown |
| `@smogon/calc` puede ir por detrás de nuestro commit de Showdown | Test de contraste con el motor (stats de todos los sets estándar y daño real). Si falla tras actualizar Showdown, revisar antes de actualizar la calculadora |
| VPN ocasional del usuario (Sophos) que bloquea webs de Pokémon | Los scripts usan solo npm y GitHub. Si una web falla, comprobar si la VPN está activa |
| Licencias: el arte es © Nintendo/TPC, y los sets de Smogon tienen copyright | Uso personal, assets fuera de git, sets base desde el repo MIT de Showdown. **La web pública sí sirve los sprites** (fase 27): proyecto no comercial con el aviso de marcas; si llegara una reclamación, `build:static` sin sprites deja la web en texto |
| La web pública ejecuta todo en el navegador del visitante: lo guardado se pierde si borra los datos del sitio, y el equipo del bot se ve con las herramientas de desarrollador | Copia de seguridad en un fichero (`/api/backup`); lo del bot, aceptado para una herramienta de práctica ([ADR-0030](adr/0030-web-estatica-con-motor-en-el-navegador.md)) |
| Crecimiento del alcance | MVP cerrado (fases 1–5) y el resto planificado por fases |
| Fidelidad en casos raros de Champions | Depende de la investigación de Showdown. Reportar o parchear vía overrides si hiciera falta |

---

## 12. Decisiones tomadas (2026-10-07)

| # | Tema | Decisión |
|---|---|---|
| 1 | Motor | **Envolver el sim de Showdown** con el mod `champions`, fijado a un commit ([ADR-0001](adr/0001-motor-de-combate.md)) |
| 2 | Plataforma | **App web local + servidor Node** (`npm run dev`). La web estática y el móvil quedan como evolución futura (variante A2) |
| 3 | Stats | **Solo Stat Points** de Champions. El modo clásico IV/EV/Tera queda como ampliación futura, con el cálculo de stats ya preparado como estrategia por formato |
| 4 | Idioma | **Español por defecto con selector de inglés** para los nombres de Pokémon, movimientos, objetos y habilidades |
| 5 | Teambuilder (2026-10-08) | Un equipo con problemas **se guarda como borrador** (solo se exige legalidad para combatir). El modo del equipo es el **preferido**: vale para los dos si es legal. Editor con lista a la izquierda y ficha a la derecha, con set sugerido ([ADR-0006](adr/0006-equipos-guardados-y-teambuilder.md)) |
| 6 | Rivales (2026-10-08) | Los rivales son una **colección aparte** (`storage/opponents/`) con su dificultad; **solo se guarda la dificultad** (no las opciones de práctica); al elegirlos en el inicio **se aplica su dificultad y se puede cambiar**; un rival generado **hay que guardarlo** para combatir contra él ([ADR-0007](adr/0007-rivales-guardados.md)) |
| 7 | Herramientas (2026-10-08) | Calculadora **en el servidor**; replays guardados **solo si se piden**; explicación del bot **tras cada turno** y **sin lo no revelado** con equipo cerrado; visor omnisciente con interruptor "Como jugador" ([ADR-0008](adr/0008-herramientas-de-practica.md)) |
| 8 | Fase 10 (2026-10-08) | «Calcular» abre la calculadora **en otra pestaña** desde el combate; E2E con Playwright **en un comando aparte y su propio job de CI**; el nivel 3 con **≤ ~1 s de media** por decisión |
| 9 | Fase 11 (2026-10-08) | Deducción de sets y estilo del rival **solo en el nivel 3** (el 2 es la referencia fija); se enseña **lo que cree de tu equipo**; **variantes de reparto** para sets propios; objetivo ≥ 67 % en individuales. La fase 12 será el **banco de pruebas de equipos** |
| 10 | Fase 12 (2026-10-09) | Banco **en la web y en la terminal**; en la web, niveles de cada lado **entre los dos más altos**; **margen con parada temprana** (± 10 por defecto); resultados **guardados** en un historial por equipo; **A/B en pares** dentro de la fase. El objetivo de la A/B en ≤ 5 min con el nivel 3 no se alcanza (≈ 14 min con ± 5): **se acepta** y se documenta el flujo rápido (criba con el nivel 2, ± 10) ([ADR-0013](adr/0013-banco-de-pruebas-con-hilos.md)) |
| 11 | Fase 13 (2026-10-09) | Acelerar el nivel 3. Con decisiones idénticas el techo era ≈ 1,4×: se aceptan **decisiones distintas con la misma fuerza** medida en el arena (poda sucesiva), ≈ 2× ([ADR-0014](adr/0014-nivel-3-mas-rapido-con-poda.md)) |
| 12 | Fase 14 (2026-10-09) | El nivel 3 **piensa en la vista previa**: el análisis **se enseña y decide** (medido; en dobles no mejoraba y se queda el nivel 2), se ve **al empezar el combate** sin lo no revelado, en una **pestaña junto al registro** ([ADR-0015](adr/0015-vista-previa-del-nivel-3.md)) |
