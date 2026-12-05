/**
 * Saved opponents (CRUD): a team for the bot plus its difficulty.
 *
 *   GET    /api/opponents            summaries of the saved opponents
 *   POST   /api/opponents            create (from the editor)
 *   POST   /api/opponents/import     create from Showdown export text
 *   GET    /api/opponents/:id
 *   PUT    /api/opponents/:id
 *   DELETE /api/opponents/:id        204
 *
 * Like teams, saved opponents may be illegal drafts: every response carries their `problems`.
 */
import { DEFAULT_RULESET } from '@colleja/core';
import {
  CreateOpponentRequestSchema,
  ImportOpponentRequestSchema,
  type ListOpponentsResponse,
  OpponentContentSchema,
  type OpponentResponse,
  type OpponentSummary,
  UpdateOpponentRequestSchema,
} from '@colleja/protocol';
import type { OpponentRepository, StoredOpponent } from '../storage/records';
import { importMembers, summarize, teamProblems } from '../teams';
import { type ApiRouter, created, IdParamsSchema, noContent, notFound, ok, parse } from './router';

const NOT_FOUND = 'Ese rival no existe.';

export function addOpponentRoutes(router: ApiRouter, opponents: OpponentRepository): void {
  router.add('GET', '/opponents', async () => {
    const stored = await opponents.list();
    return ok({ opponents: stored.map(toSummary) } satisfies ListOpponentsResponse);
  });

  router.add('POST', '/opponents', async ({ body }) => {
    const request = parse(CreateOpponentRequestSchema, body);
    return created(toResponse(await opponents.create(request.opponent)));
  });

  router.add('POST', '/opponents/import', async ({ body }) => {
    const request = parse(ImportOpponentRequestSchema, body);
    const { members, adjustments } = importMembers(request.text, request.mode);
    const content = parse(OpponentContentSchema, {
      name: request.name,
      mode: request.mode,
      ruleset: DEFAULT_RULESET,
      members,
      botLevel: request.botLevel,
    });
    return created(toResponse(await opponents.create(content), adjustments));
  });

  router.add('GET', '/opponents/:id', async ({ params }) => {
    const { id } = parse(IdParamsSchema, params);
    const stored = await opponents.get(id);
    if (!stored) throw notFound(NOT_FOUND);
    return ok(toResponse(stored));
  });

  router.add('PUT', '/opponents/:id', async ({ params, body }) => {
    const { id } = parse(IdParamsSchema, params);
    const request = parse(UpdateOpponentRequestSchema, body);
    const stored = await opponents.update(id, request.opponent);
    if (!stored) throw notFound(NOT_FOUND);
    return ok(toResponse(stored));
  });

  router.add('DELETE', '/opponents/:id', async ({ params }) => {
    const { id } = parse(IdParamsSchema, params);
    if (!(await opponents.delete(id))) throw notFound(NOT_FOUND);
    return noContent();
  });
}

export function opponentResponse(
  { opponent, updatedAt }: StoredOpponent,
  adjustments: string[] = [],
): OpponentResponse {
  return {
    opponent,
    problems: teamProblems(opponent.members, opponent.mode),
    adjustments,
    updatedAt,
  };
}

const toResponse = opponentResponse;

function toSummary({ opponent, updatedAt }: StoredOpponent): OpponentSummary {
  return { ...summarize(opponent, updatedAt), botLevel: opponent.botLevel };
}
