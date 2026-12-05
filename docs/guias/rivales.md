# Guía: rivales guardados y el meta

Cómo crear rivales para el bot (un equipo más su dificultad), guardarlos y practicar contra ellos. Las decisiones de arquitectura están en [ADR-0007](../adr/0007-rivales-guardados.md). El editor es el del [teambuilder](teambuilder.md).

La página **Rivales** es la lista de tus rivales guardados. El **[meta](#meta)** (los equipos del ladder, de solo lectura, [ADR-0022](../adr/0022-meta-del-ladder-como-rivales.md)) tiene su propia página, `/meta`, fuera del menú: se llega desde el inicio y el banco. El top 15 de torneos ([ADR-0029](../adr/0029-top-de-torneos-como-meta-de-dobles.md)) está copiado en tus rivales como «N.º 1 · …»… «N.º 15 · …», con su peso y su ejemplo real en las notas.

## Uso

Con `npm run dev`, entra en **Rivales** (cabecera) o en http://127.0.0.1:5173/rivales.

- **Individuales / Dobles** (arriba): la lista enseña los rivales de ese modo (su modo preferido; por defecto, dobles; `?modo=individuales`). Sin opción de aleatorio en esta página (decisión del 2026-12-02): el rival aleatorio se elige en el inicio.
- **Nuevo rival**, de tres maneras:
  - **De mis equipos**: copia uno de tus equipos guardados. Tu equipo no cambia.
  - **Importar**: texto de Showdown, con nombre, modo y dificultad.
  - **Nuevo rival**: el editor vacío.

  La copia se abre en el editor **sin guardar**: hay que guardarlos para poder usarlos (el aviso de cambios sin guardar te lo recuerda).
- **Editor** (`/rivales/nuevo` o `/rivales/<id>`): el mismo del teambuilder, con el selector de **dificultad** en la cabecera.
- **Lista**: cada rival con sus iconos, el modo preferido, la dificultad, la fecha y si es legal. Acciones: **Usar como rival**, **Editar**, **Duplicar** y **Borrar** (pide confirmación).
- **Inicio**: en "Equipo rival", elige **Aleatorio**, **Guardado**, **Meta** o **Pegado**. Al elegir un rival guardado se aplica su dificultad, que aún puedes cambiar; si la cambias, el inicio te recuerda la guardada ("Usar esa"). Un rival legal vale para individuales y dobles.

Las opciones de práctica (vista previa, equipo abierto) no se guardan con el rival: son de cada combate.

Los rivales se guardan en `storage/opponents/<id>.json` (no versionado), legibles y editables a mano:

```json
{
  "version": 1,
  "updatedAt": "2026-10-08T10:00:00.000Z",
  "opponent": {
    "id": "…", "name": "Lluvia", "mode": "doubles", "ruleset": "champions-regmc",
    "members": [ … ], "botLevel": 2
  },
  "export": "Pelipper @ Damp Rock\nAbility: Drizzle\n…"
}
```

## Arquitectura

| Pieza | Qué hace |
|---|---|
| `@colleja/protocol` (`opponents.ts`) | `OpponentContentSchema` (`TeamContentSchema` + `botLevel`), `SavedOpponentSchema`, los cuerpos y respuestas de `/api/opponents` y `OpponentSummary`. `battle.ts`: `opponent: { kind: 'saved', opponentId }` |
| `apps/server` | `storage/json-repository.ts` (`FileJsonRepository`, compartido con los equipos), `opponents/opponent-repository.ts` |
| `packages/service` | `teams.ts` (resumen e importación comunes), `api/opponents.ts` y `BattleManager.rivalTeam` (`battles/battle-manager.ts`) |
| `apps/web` (`features/teams/`) | `editor-destination.ts` (`TEAM_DESTINATION`, `OPPONENT_DESTINATION`), `OpponentsPage`, `components/BotLevelSelect`, y la lista compartida (`SavedList`, `SavedCard`, `ImportSavedDialog`) |
| `apps/web` (`features/setup/`) | `setup-store.ts` (`opponentKind: 'random' \| 'saved' \| 'team'`, `opponentId`) y `SavedTeamPicker` (sirve para tu equipo y para el rival) |
| `apps/web` (`lib/use-meta.ts`) | `useMeta()` y `botLevelName()`: los niveles del bot de `GET /api/meta`, pedidos una vez |

### API

| Petición | Respuesta |
|---|---|
| `GET /api/opponents` | `{ opponents: OpponentSummary[] }` (como los de equipos, más `botLevel`), los más recientes primero |
| `POST /api/opponents` `{ opponent }` | 201 + `OpponentResponse` (`opponent`, `problems`, `adjustments`, `updatedAt`) |
| `POST /api/opponents/import` `{ text, name, mode, botLevel }` | 201 + `OpponentResponse`; `adjustments` lista las líneas no leídas y los recortes |
| `GET /api/opponents/:id` · `PUT /api/opponents/:id` `{ opponent }` | `OpponentResponse` |
| `DELETE /api/opponents/:id` | 204 |

Errores: 400 con `details` en español y 404 (`Ese rival no existe.`). En `battle:start`, un rival guardado inexistente o ilegal da `battle:error` de tipo `team` (`Ese rival guardado no existe.`, `El rival «X» no se puede usar.`).

### Reglas

- La dificultad del combate es siempre `botLevel` del mensaje: la web la rellena con la del rival. El servidor no lee la del fichero.
- El bot sigue sin conocer tus sets con equipo cerrado: un rival guardado no cambia eso.
- Una colección nueva (p. ej. replays) se añade con su `JsonFileFormat` y una subclase de `FileJsonRepository`, nunca escribiendo ficheros a mano.
- Los tests del servidor usan carpetas temporales (`tempTeamsDir()`, `tempOpponentsDir()` y `testServer({ teamsDir, opponentsDir })`).

## Meta

`/meta` (enlace «Actualizarlo» del inicio y del banco): los equipos del meta del ladder de Showdown, **de solo lectura**, cada uno con su **peso**: la parte del meta de su modo que representa. Sirven para practicar contra lo que se juega y para el [banco «Contra el meta»](banco.md#contra-el-meta).

- **De dónde salen**:
  - Los **sets**, de las estadísticas mensuales de Smogon con **corte 1760**: lo más usado que es legal en Champions.
  - Los **equipos de dobles**: el **top 20 de torneos** de Champions ([ADR-0029](../adr/0029-top-de-torneos-como-meta-de-dobles.md)). Son los arquetipos con más equipos según el «team usage» de Pikalytics (equipos de Limitless con los mismos seis y las mismas Megas; los que comparten 5 de 6 cuentan como uno). Cada uno pesa lo que su número de equipos y lleva un ejemplo real (jugador y torneo) cuando lo hay. Solo las especies salen de la lista: los sets, de Smogon. Con `--from-replays`, como antes: replays públicos (rating ≥ 1500) agrupados por arquetipo (4 especies en común), con el peso de su grupo.
  - En **individuales** no hay replays con rating alto: cada equipo crece desde una especie muy usada con sus compañeros más probables, y su peso (el uso de esa especie) es aproximado.

  Todo equipo pasa por el validador.
- **El bot supone estos sets** (fase 22, [ADR-0024](../adr/0024-sets-del-meta-para-predecir-al-rival.md)): la instantánea guarda también, por modo, los **6 sets más probables de cada especie** con su peso (`sets`; combinaciones de las habilidades, objetos y repartos más usados con los movimientos más usados). En todo combate de la web y en el banco, el bot los supone para tus Pokémon antes que los sets estándar. Sin meta (o con una instantánea anterior a la fase 22), los estándar; actualizar el meta los regenera.
- **Acciones**:
  - **Usar como rival**: abre el inicio con ese equipo.
  - **Copiar a mis rivales**: crea un rival guardado editable con la dificultad por defecto y abre el editor.

  No se pueden editar ni borrar.
- **Actualizar meta** (o `npm run meta:update`): descarga las estadísticas del último mes (unos segundos) y guarda la instantánea nueva. Si Smogon aún no tiene estadísticas de la regulación vigente (las primeras semanas de una nueva), usa las de la regulación del top de torneos (`TOURNAMENT_STATS_FORMATS`). Con `--from-replays` descarga además unos 300 replays nuevos de dobles (≈ 1 por segundo, unos 5 minutos). La página sigue lo que hace. Si Smogon ya tiene un mes más nuevo, lo avisa (lo consulta como mucho una vez al día). Nunca se actualiza sola al arrancar.

```bash
npm run meta:update                                  # el último mes, 300 replays nuevos
npm run meta:update -- --month 2026-09 --replays 0   # un mes concreto, solo con los replays guardados
npm run meta:update -- --from-replays               # equipos de dobles de replays, no del top de torneos
npm run meta:update -- --help                        # --cutoff, --teams, --min-rating
```

**Renovar el top de torneos** (nueva regulación o resultados nuevos), en `packages/metagame/src/tournaments.ts`:

1. Del «team usage» de Pikalytics (`pikalytics.com/team-usage`), junta los equipos que comparten 5 de 6 especies (suma sus recuentos) y quédate con los 20 de más equipos.
2. Pon en `TOURNAMENT_TEAMS` sus especies (ids de `@colleja/data`, las Megas como Megas), su número de equipos y un ejemplo real con esos seis (top 8 de los Regionales en Limitless, o si no un torneo online).
3. Cambia `TOURNAMENT_REGULATION` y `TOURNAMENT_STATS_FORMATS` a esa regulación.
4. `npm run check` (el test exige 20 equipos, ordenados y sin dos que compartan 5 especies) y `npm run meta:update`.

Las instantáneas se guardan en `storage/metagame/<mes>-<corte>.json`, una por mes y corte, y se conservan las viejas para el historial del banco. Los replays van a `datasets/ladder/` (los mismos que usa `npm run ladder:*`). Si falla con `SEC_E_UNTRUSTED_ROOT`, es la VPN.

| Pieza | Qué hace |
|---|---|
| `@colleja/metagame` (solo Node) | `smogon.ts` (estadísticas), `replay-fetch.ts` y `replay-store.ts` (replays y su vista previa), `sets.ts` (`UsageIndex`, `buildSet`), `priors.ts` (`buildSetPriors`: los sets que se juegan con su peso), `teams.ts` (`clusterTeams`, `teammateTeams`, `buildTeam`), `tournaments.ts` (`TOURNAMENT_TEAMS`: el top de torneos), `naming.ts`, `snapshot.ts` (`buildSnapshot`, puro y determinista), `store.ts` (`FileMetagameStore`, el único que escribe `storage/metagame/`) y `update.ts` (`updateMetagame`) |
| `@colleja/protocol` (`metagame.ts`) | `MetagameSnapshotSchema`, `MetagameTeamSchema` y las respuestas. `battle.ts`: `opponent: { kind: 'metagame', snapshotId, teamId }` |
| `apps/server` | `metagame/metagame-manager.ts` (actualización en segundo plano, una a la vez; último mes cacheado) y `routes/metagame.ts` (`/latest` y `/update`, solo con servidor) |
| `packages/service` | `metagame.ts` (`MetagameCatalog`) y `api/metagame.ts` (listar, ver y copiar equipos; también en la web estática, con el meta publicado) |
| `apps/web` | `features/teams/MetagameSection.tsx`, la página `/meta` y el rival «Meta» del inicio |
| `tools/metagame` | `npm run meta:update` |

| Petición | Respuesta |
|---|---|
| `GET /api/metagame` | La instantánea activa (sin equipos ni sets), sus equipos como resúmenes con `weight` y `archetype`, las anteriores y el estado de la actualización |
| `GET /api/metagame/latest` | El último mes de Smogon y si es más nuevo (`METAGAME_LATEST=off` no consulta) |
| `POST /api/metagame/update` `{ month?, cutoff? }` | 202 con el estado; 409 si ya se está actualizando |
| `GET /api/metagame/:snapshotId/teams/:teamId` | El equipo |
| `POST /api/metagame/:snapshotId/teams/:teamId/copy` `{ botLevel }` | 201 + `OpponentResponse` (un rival guardado nuevo) |

## Tests relevantes

| Fichero | Qué cubre |
|---|---|
| `packages/protocol/test/protocol.test.ts` | Ida y vuelta del rival y sus cuerpos; `opponent: { kind: 'saved' }` sin id o con un id inseguro se rechaza |
| `apps/server/test/opponents.test.ts` | `FileOpponentRepository` (fichero legible, otro tipo de fichero se ignora), CRUD por HTTP (400, 404, problemas, importar), persistencia tras reiniciar y `battle:start` contra un rival guardado en los dos modos (el bot lleva exactamente ese equipo y ese nivel), con error si no existe o es ilegal |
| `apps/server/test/teams.test.ts` | Los mismos tests de equipos de la fase 6, ahora sobre el repositorio genérico |
| `apps/web/test/opponents.test.tsx` | El store guarda en la API de cada destino, el filtro Individuales / Dobles (sin «Meta» ni «Aleatorio»), la lista (borrar con confirmación), "Usar como rival" y el inicio con un rival guardado (aplica su dificultad y se puede cambiar) |
| `packages/metagame/test/metagame.test.ts` | Estadísticas e índices, nombres de la vista previa, sets (Megas, Item Clause, límites de Stat Points), arquetipos independientes del orden, instantánea determinista con equipos legales y pesos que suman 1, y la actualización sin red (Smogon falso y replays en una carpeta temporal) |
| `apps/server/test/metagame.test.ts` | Lista y equipo, sin `PUT` ni `DELETE`, copiar a mis rivales, una actualización a la vez y sus errores, el aviso de mes nuevo, combatir contra un equipo del meta y el banco pesado |
| `apps/web/test/metagame.test.tsx` | La página `/meta` (pesos, solo lectura, copiar, usar como rival, actualizar) y el rival «Meta» del inicio |
| `tools/e2e/specs/metagame.spec.ts` | Una instantánea en la carpeta temporal, la lista y copiar un equipo a mis rivales |
