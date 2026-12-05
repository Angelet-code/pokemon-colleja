import { readFileSync } from 'node:fs';
import { RandomAgent } from '@colleja/bot';
import { type AgentContext, isActionable, type PokemonSet } from '@colleja/core';
import { type ServerMessage, ServerMessageSchema } from '@colleja/protocol';
import { describe, expect, it } from 'vitest';
import { BattleConnection, BattleManager, memoryStorage, singleSnapshot } from '../src';

const TEAM_TEXT = readFileSync(
  new URL('../../../tools/smoke/fixtures/equipo-a.txt', import.meta.url),
  'utf8',
);

describe('battle connection', () => {
  it('plays a whole battle against the bot and saves its replay', async () => {
    const storage = memoryStorage();
    const manager = new BattleManager(storage, singleSnapshot(null));
    const inbox: ServerMessage[] = [];
    const connection = new BattleConnection(manager, (message) => {
      inbox.push(ServerMessageSchema.parse(message));
    });
    const player = new RandomAgent({ seed: 'conexion' });
    let battleId = '';
    let team: PokemonSet[] = [];
    const log: string[] = [];

    connection.receive(
      JSON.stringify({
        type: 'battle:start',
        mode: 'singles',
        team: TEAM_TEXT,
        opponent: { kind: 'random' },
        botLevel: 0,
        options: { teamPreview: true, openTeamSheets: false },
        seed: 'conexion',
      }),
    );
    let ended = false;
    for (let step = 0; step < 500 && !ended; step++) {
      await connection.settled();
      const messages = inbox.splice(0);
      if (messages.length === 0) break;
      for (const message of messages) {
        if (message.type === 'battle:error') throw new Error(message.message);
        if (message.type === 'battle:started') {
          battleId = message.battleId;
          team = message.team;
        }
        if (message.type !== 'battle:update') continue;
        log.push(...message.lines);
        ended = message.status.ended;
        if (message.request && isActionable(message.request)) {
          const context: AgentContext = {
            side: 'p1',
            mode: 'singles',
            request: message.request,
            log,
            team,
            opponentTeam: null,
          };
          const choice = await player.choose(context);
          connection.receive(JSON.stringify({ type: 'battle:choose', battleId, choice }));
        }
      }
    }
    expect(ended).toBe(true);

    connection.receive(JSON.stringify({ type: 'battle:save-replay', battleId }));
    await connection.settled();
    expect(await storage.replays.list()).toHaveLength(1);
  });

  it('answers malformed messages without breaking', async () => {
    const manager = new BattleManager(memoryStorage(), singleSnapshot(null));
    const inbox: ServerMessage[] = [];
    const connection = new BattleConnection(manager, (message) => inbox.push(message));
    connection.receive('{no es json');
    connection.receive(JSON.stringify({ type: 'battle:undo', battleId: 'otro' }));
    await connection.settled();
    expect(inbox.map((message) => message.type)).toEqual(['battle:error', 'battle:error']);
  });
});
