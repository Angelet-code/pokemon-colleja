/**
 * Teams: checking pasted text, random teams and the saved teams (CRUD).
 *
 *   POST   /api/teams/validate   text → problems
 *   POST   /api/teams/random     a legal random team
 *   GET    /api/teams            summaries of the saved teams
 *   POST   /api/teams            create (from the editor)
 *   POST   /api/teams/import     create from Showdown export text
 *   GET    /api/teams/:id
 *   PUT    /api/teams/:id
 *   DELETE /api/teams/:id        204
 *
 * Saved teams may be illegal drafts: every response carries their `problems`.
 */
import { DEFAULT_RULESET, formatShowdownTeam } from '@colleja/core';
import {
  CreateTeamRequestSchema,
  ImportTeamRequestSchema,
  type ListTeamsResponse,
  RandomTeamRequestSchema,
  type RandomTeamResponse,
  TeamContentSchema,
  type TeamResponse,
  UpdateTeamRequestSchema,
  ValidateTeamRequestSchema,
  type ValidateTeamResponse,
} from '@colleja/protocol';
import { generateTeam } from '@colleja/teamgen';
import { randomSeed } from '../ids';
import type { StoredTeam, TeamRepository } from '../storage/records';
import { importMembers, readTeam, summarize, teamProblems } from '../teams';
import { type ApiRouter, created, IdParamsSchema, noContent, notFound, ok, parse } from './router';

const NOT_FOUND = 'Ese equipo no existe.';

export function addTeamRoutes(router: ApiRouter, teams: TeamRepository): void {
  router.add('POST', '/teams/validate', ({ body }) => {
    const request = parse(ValidateTeamRequestSchema, body);
    const { team, problems } = readTeam(request.team, request.mode);
    return ok({ valid: problems.length === 0, problems, team } satisfies ValidateTeamResponse);
  });

  router.add('POST', '/teams/random', ({ body }) => {
    const request = parse(RandomTeamRequestSchema, body ?? {});
    const seed = request.seed ?? randomSeed();
    const team = generateTeam(request.mode, { seed });
    return ok({ seed, team, text: formatShowdownTeam(team) } satisfies RandomTeamResponse);
  });

  router.add('GET', '/teams', async () => {
    const stored = await teams.list();
    return ok({
      teams: stored.map(({ team, updatedAt }) => summarize(team, updatedAt)),
    } satisfies ListTeamsResponse);
  });

  router.add('POST', '/teams', async ({ body }) => {
    const request = parse(CreateTeamRequestSchema, body);
    return created(toResponse(await teams.create(request.team)));
  });

  router.add('POST', '/teams/import', async ({ body }) => {
    const request = parse(ImportTeamRequestSchema, body);
    const { members, adjustments } = importMembers(request.text, request.mode);
    const content = parse(TeamContentSchema, {
      name: request.name,
      mode: request.mode,
      ruleset: DEFAULT_RULESET,
      members,
    });
    return created(toResponse(await teams.create(content), adjustments));
  });

  router.add('GET', '/teams/:id', async ({ params }) => {
    const { id } = parse(IdParamsSchema, params);
    const stored = await teams.get(id);
    if (!stored) throw notFound(NOT_FOUND);
    return ok(toResponse(stored));
  });

  router.add('PUT', '/teams/:id', async ({ params, body }) => {
    const { id } = parse(IdParamsSchema, params);
    const request = parse(UpdateTeamRequestSchema, body);
    const stored = await teams.update(id, request.team);
    if (!stored) throw notFound(NOT_FOUND);
    return ok(toResponse(stored));
  });

  router.add('DELETE', '/teams/:id', async ({ params }) => {
    const { id } = parse(IdParamsSchema, params);
    if (!(await teams.delete(id))) throw notFound(NOT_FOUND);
    return noContent();
  });
}

function toResponse({ team, updatedAt }: StoredTeam, adjustments: string[] = []): TeamResponse {
  return { team, problems: teamProblems(team.members, team.mode), adjustments, updatedAt };
}
