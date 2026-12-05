/**
 * The metagame: read-only rivals built from the ladder and the tournaments (fase 20,
 * ADR-0022, ADR-0029).
 *
 *   GET  /api/metagame                                   the active snapshot and its teams
 *   GET  /api/metagame/:snapshotId/teams/:teamId         one team
 *   POST /api/metagame/:snapshotId/teams/:teamId/copy    copies it to the saved opponents (201)
 *
 * There is no way to change or delete a metagame team: copy it to edit it. Updating the
 * metagame needs Node and the network: only the local server offers it (`/metagame/update`,
 * `/metagame/latest`).
 */
import { DEFAULT_RULESET } from '@colleja/core';
import {
  CopyMetagameTeamRequestSchema,
  type MetagameResponse,
  MetagameSnapshotIdSchema,
  MetagameTeamIdSchema,
  type MetagameTeamResponse,
} from '@colleja/protocol';
import { z } from 'zod';
import type { MetagameCatalog } from '../metagame';
import type { OpponentRepository } from '../storage/records';
import { opponentResponse } from './opponents';
import { type ApiRouter, created, notFound, ok, parse } from './router';

const NOT_FOUND = 'Ese equipo del meta no existe.';

const TeamParamsSchema = z.object({
  snapshotId: MetagameSnapshotIdSchema,
  teamId: MetagameTeamIdSchema,
});

export function addMetagameRoutes(
  router: ApiRouter,
  metagame: MetagameCatalog,
  opponents: OpponentRepository,
): void {
  router.add('GET', '/metagame', () => {
    const snapshot = metagame.active();
    const older = metagame.source.ids().filter((id) => id !== snapshot?.id);
    const update = metagame.updateStatus();
    if (!snapshot)
      return ok({ snapshot: null, teams: [], older, update } satisfies MetagameResponse);
    const { teams: _teams, sets: _sets, ...info } = snapshot;
    return ok({
      snapshot: info,
      teams: metagame.teamSummaries(snapshot),
      older,
      update,
    } satisfies MetagameResponse);
  });

  router.add('GET', '/metagame/:snapshotId/teams/:teamId', ({ params }) => {
    const { snapshotId, teamId } = parse(TeamParamsSchema, params);
    const team = metagame.team(snapshotId, teamId);
    if (!team) throw notFound(NOT_FOUND);
    return ok({ snapshotId, team } satisfies MetagameTeamResponse);
  });

  router.add('POST', '/metagame/:snapshotId/teams/:teamId/copy', async ({ params, body }) => {
    const { snapshotId, teamId } = parse(TeamParamsSchema, params);
    const request = parse(CopyMetagameTeamRequestSchema, body);
    const team = metagame.team(snapshotId, teamId);
    if (!team) throw notFound(NOT_FOUND);
    const stored = await opponents.create({
      name: `Meta ${snapshotId.slice(0, 7)} · ${team.name}`.slice(0, 48),
      mode: team.mode,
      ruleset: DEFAULT_RULESET,
      members: team.members,
      botLevel: request.botLevel,
    });
    return created(opponentResponse(stored));
  });
}
