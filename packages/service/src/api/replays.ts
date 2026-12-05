/**
 * Saved replays. They are created from a finished battle (`battle:save-replay`), never by
 * REST: the battle room is the only source of a replay.
 *
 *   GET    /api/replays          summaries, most recent first
 *   GET    /api/replays/:id      the full replay (omniscient: the battle is over)
 *   PATCH  /api/replays/:id      renames it ({ name })
 *   DELETE /api/replays/:id      204
 */
import {
  type ListReplaysResponse,
  RenameReplayRequestSchema,
  type ReplaySummary,
} from '@colleja/protocol';
import type { ReplayRepository, StoredReplay } from '../storage/records';
import { type ApiRouter, IdParamsSchema, noContent, notFound, ok, parse } from './router';

const NOT_FOUND = 'Ese replay no existe.';

export function addReplayRoutes(router: ApiRouter, replays: ReplayRepository): void {
  router.add('GET', '/replays', async () => {
    const stored = await replays.list();
    return ok({ replays: stored.map(toSummary) } satisfies ListReplaysResponse);
  });

  router.add('GET', '/replays/:id', async ({ params }) => {
    const { id } = parse(IdParamsSchema, params);
    const stored = await replays.get(id);
    if (!stored) throw notFound(NOT_FOUND);
    return ok(stored);
  });

  router.add('PATCH', '/replays/:id', async ({ params, body }) => {
    const { id } = parse(IdParamsSchema, params);
    const request = parse(RenameReplayRequestSchema, body);
    const stored = await replays.get(id);
    if (!stored) throw notFound(NOT_FOUND);
    const { id: _, ...content } = stored.replay;
    const renamed = await replays.update(id, { ...content, name: request.name });
    if (!renamed) throw notFound(NOT_FOUND);
    return ok(renamed);
  });

  router.add('DELETE', '/replays/:id', async ({ params }) => {
    const { id } = parse(IdParamsSchema, params);
    if (!(await replays.delete(id))) throw notFound(NOT_FOUND);
    return noContent();
  });
}

function toSummary({ replay: saved, updatedAt }: StoredReplay): ReplaySummary {
  const { replay } = saved;
  return {
    id: saved.id,
    name: saved.name,
    mode: replay.mode,
    players: { p1: replay.players.p1.name, p2: replay.players.p2.name },
    species: {
      p1: replay.players.p1.team.map((set) => set.species),
      p2: replay.players.p2.team.map((set) => set.species),
    },
    shiny: {
      p1: replay.players.p1.team.map((set) => Boolean(set.shiny)),
      p2: replay.players.p2.team.map((set) => Boolean(set.shiny)),
    },
    winner: replay.winner ?? null,
    turns: replay.turns,
    botLevel: saved.botLevel,
    opponentKind: saved.opponentKind,
    updatedAt,
  };
}
