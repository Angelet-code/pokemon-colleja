# ADR-0029 — El top de torneos como meta de dobles

- **Estado**: Aceptado (2026-12-02)
- **Contexto previo**: [ADR-0022](0022-meta-del-ladder-como-rivales.md) · **Guía**: [rivales](../guias/rivales.md#meta)

## Contexto

Los equipos de dobles del meta salían de agrupar replays públicos (rating ≥ 1500), y el usuario se quejó de que casi todos los rivales llevaban Milotic y Salamence. Los rivales guardados que tenía venían de ahí: 15 «Milotic #1…#15» con casi el mismo núcleo (Milotic, Salamence, Sneasler, Rillaboom, Gholdengo y Tyranitar). Los replays con rating alto son pocos y sesgados hacia lo que guardan unos cuantos jugadores.

El usuario pidió (2026-12-02) el **top 20 de equipos de dobles** que más te encuentras en torneos y en el ladder alto, con variedad y con ejemplos reales. Decidió:

- **Solo dobles** (de individuales casi no hay equipos completos publicados).
- El **top de la Regulación M-C**, que sigue siendo legal en M-D, hasta que haya resultados de M-D.
- Borrar casi todos los rivales «Milotic» guardados.

## Decisión

- **Lista curada en el código** (`TOURNAMENT_TEAMS`, `packages/metagame/src/tournaments.ts`). Son los 20 arquetipos con más equipos en torneos, según el «team usage» de Pikalytics (equipos con los mismos seis y las mismas Megas, de Limitless), leído el 2026-12-02.
  - Los equipos que comparten **5 de 6** especies se cuentan como un arquetipo: lo representa la variante más común y su recuento es la suma.
  - Cada arquetipo lleva un **ejemplo real** con esos seis cuando lo hay (top 8 de los Regionales de Fráncfort, Baltimore, Louisville, Niza y Stuttgart; si no, un torneo online).
  - El peso de cada uno es su número de equipos.
- **Solo las especies salen de la lista**: los sets siguen saliendo de las estadísticas de Smogon con corte 1760 (`buildTeam`) y pasan por el validador, como todo el meta.
- **`updateMetagame` la usa por defecto** para dobles (`teamsFrom: 'tournaments'`). Así ya no descarga replays: la actualización tarda segundos en lugar de unos 5 minutos. Los replays siguen disponibles con `tournaments: []` (`npm run meta:update -- --from-replays`). Individuales no cambia: equipos crecidos por compañeros.
- **Regulación nueva**: si Smogon no tiene estadísticas de la regulación vigente, los sets salen de las de la regulación de la lista (`TOURNAMENT_STATS_FORMATS`). La web lo dice en el paso de la actualización.
- `MetagameTeam.example` (opcional) llega a la web, que lo enseña bajo el nombre.

## Consecuencias

- **Variedad**: ningún par de equipos comparte 5 especies (lo comprueba un test). Milotic sale en 1 de 20 y Salamence en 3.
- **La lista se renueva a mano**: con resultados de una regulación nueva, se cambia `TOURNAMENT_TEAMS`, `TOURNAMENT_REGULATION` y `TOURNAMENT_STATS_FORMATS` siguiendo la guía.
- Las instantáneas anteriores (de replays) siguen siendo válidas. El banco ya compara solo bancos hechos con la misma instantánea.
