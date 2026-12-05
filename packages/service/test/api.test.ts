import { readFileSync } from 'node:fs';
import type {
  ListOpponentsResponse,
  ListTeamsResponse,
  MetagameSnapshot,
  TeamResponse,
} from '@colleja/protocol';
import { describe, expect, it } from 'vitest';
import { createApi, MetagameCatalog, memoryStorage, singleSnapshot } from '../src';

const TEAM_TEXT = readFileSync(
  new URL('../../../tools/smoke/fixtures/equipo-a.txt', import.meta.url),
  'utf8',
);

function api(snapshot: MetagameSnapshot | null = null) {
  return createApi(memoryStorage(), new MetagameCatalog(singleSnapshot(snapshot)));
}

describe('API without a network', () => {
  it('saves, lists, updates and deletes a team', async () => {
    const router = api();
    const created = await router.handle({
      method: 'POST',
      path: '/api/teams/import',
      body: { name: 'Prueba', mode: 'singles', text: TEAM_TEXT },
    });
    expect(created.status).toBe(201);
    const team = (created.body as TeamResponse).team;
    expect(team.members).toHaveLength(6);
    expect((created.body as TeamResponse).problems).toEqual([]);

    const list = await router.handle({ method: 'GET', path: '/api/teams' });
    expect((list.body as ListTeamsResponse).teams.map((entry) => entry.name)).toEqual(['Prueba']);

    const updated = await router.handle({
      method: 'PUT',
      path: `/api/teams/${team.id}`,
      body: { team: { ...team, name: 'Otro nombre' } },
    });
    expect((updated.body as TeamResponse).team.name).toBe('Otro nombre');

    expect((await router.handle({ method: 'DELETE', path: `/api/teams/${team.id}` })).status).toBe(
      204,
    );
    expect((await router.handle({ method: 'GET', path: `/api/teams/${team.id}` })).status).toBe(
      404,
    );
  });

  it('answers 400 with the problems and 404 for unknown routes', async () => {
    const router = api();
    const bad = await router.handle({ method: 'POST', path: '/api/teams', body: { team: {} } });
    expect(bad.status).toBe(400);
    expect(bad.body).toMatchObject({ error: 'Petición no válida.' });
    expect((await router.handle({ method: 'GET', path: '/api/nada' })).status).toBe(404);
    expect((await router.handle({ method: 'GET', path: '/api/teams/no%20valido' })).status).toBe(
      400,
    );
  });

  it('calculates damage', async () => {
    const router = api();
    const { team } = (
      await router.handle({
        method: 'POST',
        path: '/api/teams/validate',
        body: { mode: 'singles', team: TEAM_TEXT },
      })
    ).body as { team: { moves: string[] }[] };
    const [attacker, defender] = team;
    const response = await router.handle({
      method: 'POST',
      path: '/api/calc',
      body: {
        attacker: { set: attacker },
        defender: { set: defender },
        move: attacker?.moves[0],
        field: { doubles: false },
      },
    });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ attacker: {}, defender: {} });
  });

  it('copies a metagame team to the opponents', async () => {
    const validated = await api().handle({
      method: 'POST',
      path: '/api/teams/validate',
      body: { mode: 'doubles', team: TEAM_TEXT },
    });
    const { team } = validated.body as { team: MetagameSnapshot['teams'][number]['members'] };
    const snapshot = {
      id: '2026-11-1760',
      month: '2026-11',
      cutoff: 1760,
      createdAt: '2026-12-01T00:00:00.000Z',
      teams: [
        {
          id: 'top-1',
          name: 'Top 1',
          mode: 'doubles',
          members: team,
          archetype: 'Prueba',
          weight: 1,
        },
      ],
    } as unknown as MetagameSnapshot;
    const router = api(snapshot);
    const listed = await router.handle({ method: 'GET', path: '/api/metagame' });
    expect(listed.body).toMatchObject({ snapshot: { id: '2026-11-1760' }, older: [] });
    const copied = await router.handle({
      method: 'POST',
      path: '/api/metagame/2026-11-1760/teams/top-1/copy',
      body: { botLevel: 3 },
    });
    expect(copied.status).toBe(201);
    const opponents = await router.handle({ method: 'GET', path: '/api/opponents' });
    expect((opponents.body as ListOpponentsResponse).opponents).toHaveLength(1);
  });
});
