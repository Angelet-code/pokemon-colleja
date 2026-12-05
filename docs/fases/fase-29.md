# Fase 29 (propuesta) — El top del meta se actualiza solo

> **Brief de la fase.** Escrito el 2026-12-05 al cerrar la [fase 27](fase-27.md) (la web pública). El usuario preguntó si el top de rivales podía **actualizarse solo**. Hoy el top 20 de dobles es una lista a mano (`TOURNAMENT_TEAMS`, [ADR-0029](../adr/0029-top-de-torneos-como-meta-de-dobles.md)) y la web pública ve la instantánea que se publicó con ella ([ADR-0030](../adr/0030-web-estatica-con-motor-en-el-navegador.md)). El orden respecto a la [fase 28](fase-28.md) (combos en la vista previa) lo decide el usuario. Lee antes [AGENTS.md](../../AGENTS.md), la [guía de rivales](../guias/rivales.md#meta) y la [de despliegue](../guias/despliegue.md).

## Objetivo

Que la web pública tenga cada semana el meta del momento sin que nadie toque nada: sets de Smogon del último mes y, en dobles, los arquetipos más jugados en torneos recientes, calculados por la CI y desplegados con la web.

## Punto de partida (verificado el 2026-12-05)

- `npm run meta:update` hace la instantánea (`buildSnapshot`, pura y determinista) y la publica en `apps/web/public/data/metagame.json`; el job `deploy` de la CI sube la web en cada push a `main`.
- Los arquetipos de torneos salen de `TOURNAMENT_TEAMS` (`packages/metagame/src/tournaments.ts`): especies, número de equipos y un ejemplo real, copiados a mano de Pikalytics y Limitless el 2026-12-02.
- Los sets salen de Smogon (`/stats/<mes>/chaos/…`); si no hay regulación vigente, de `TOURNAMENT_STATS_FORMATS`.
- **Sin verificar**: qué ofrece Limitless (o Pikalytics) en formato máquina para Champions (API pública, listas de equipos de torneos, condiciones de uso y límites). Es lo primero que hay que comprobar.

## Diseño recomendado

1. **Fuente de torneos automática**: un lector (`packages/metagame/src/tournament-source.ts`) que descarga los equipos de los torneos de las últimas N semanas y los agrupa en arquetipos con la regla de hoy (los que comparten 5 de 6 especies cuentan como uno), con peso por número de equipos y su mejor resultado como ejemplo. `TOURNAMENT_TEAMS` queda como respaldo si la fuente falla.
2. **Job programado** en la CI (`schedule`, semanal): `npm run meta:update`, y si `metagame.json` cambió, commit con `chore(meta): …` a `main` (que despliega). Sin cambios, nada.
3. **En la web**, la fecha del meta visible en `/meta` (ya está en la instantánea).

## Tests

- El lector con una respuesta falsa recortada en `test/fixtures/` (nada de red en el check), agrupación determinista e independiente del orden.
- `buildSnapshot` sigue siendo determinista con la fuente nueva.

## Criterios de «hecho»

- Un lanzamiento manual del job (`workflow_dispatch`) actualiza el meta y despliega; uno sin cambios no hace commit.
- La guía de rivales explica de dónde sale el top y cómo forzarlo.

## Fuera de alcance

- Cambiar los sets (siguen de Smogon).
- Rivales por regulación o por fecha elegibles en la web.
