import { readFileSync } from 'node:fs';
import type { TeamResponse } from '@colleja/protocol';
import { memoryStorage } from '@colleja/service';
import { afterEach, describe, expect, it } from 'vitest';
import { Backend } from '../src/backend/backend';
import type { FromWorker } from '../src/backend/messages';

const TEAM_TEXT = readFileSync(
  new URL('../../../tools/smoke/fixtures/equipo-a.txt', import.meta.url),
  'utf8',
);

let backend: Backend | null = null;
afterEach(() => backend?.dispose());

function start() {
  const outbox: FromWorker[] = [];
  backend = new Backend(memoryStorage(), null, (message) => outbox.push(message), {
    sweep: false,
  });
  return { backend, outbox };
}

describe('backend of the static web', () => {
  it('answers REST requests with their id, status and body', async () => {
    const { backend, outbox } = start();
    await backend.receive({
      kind: 'api',
      id: 7,
      method: 'POST',
      path: '/api/teams/import',
      body: { name: 'Navegador', mode: 'singles', text: TEAM_TEXT },
    });
    await backend.receive({ kind: 'api', id: 8, method: 'GET', path: '/api/nada' });
    const [created, missing] = outbox;
    expect(created).toMatchObject({ kind: 'api', id: 7, status: 201 });
    expect((created as { body: TeamResponse }).body.team.name).toBe('Navegador');
    expect(missing).toMatchObject({ kind: 'api', id: 8, status: 404 });
  });

  it('plays battles on each connection and closes them', async () => {
    const { backend, outbox } = start();
    await backend.receive({
      kind: 'battle',
      connection: 3,
      data: JSON.stringify({
        type: 'battle:start',
        mode: 'singles',
        team: TEAM_TEXT,
        opponent: { kind: 'random' },
        botLevel: 0,
        options: { teamPreview: true, openTeamSheets: false },
        seed: 'navegador',
      }),
    });
    await backend.settled();
    const types = outbox.map((message) =>
      message.kind === 'battle' ? `${message.connection}:${message.message.type}` : message.kind,
    );
    expect(types.slice(0, 2)).toEqual(['3:battle:started', '3:battle:update']);
    await backend.receive({ kind: 'battle-close', connection: 3 });
  });
});
