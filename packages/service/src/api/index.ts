/** The REST API of the app as one router (ADR-0030). */
import { BOT_LEVELS, DEFAULT_BOT_LEVEL } from '@colleja/bot';
import { meta } from '@colleja/data';
import type { MetaResponse } from '@colleja/protocol';
import type { MetagameCatalog } from '../metagame';
import type { SavedStorage } from '../storage/records';
import { addBackupRoutes } from './backup';
import { addCalcRoutes } from './calc';
import { addCollectionRoutes } from './collection';
import { addMetagameRoutes } from './metagame';
import { addOpponentRoutes } from './opponents';
import { addReplayRoutes } from './replays';
import { ApiRouter, ok } from './router';
import { addTeamRoutes } from './teams';

export function createApi(storage: SavedStorage, metagame: MetagameCatalog): ApiRouter {
  const router = new ApiRouter();
  router.add('GET', '/meta', () =>
    ok({
      regulation: meta.regulation,
      showdown: { ...meta.showdown },
      // Typed with the protocol's levels: this stops compiling if the bot levels ever diverge.
      botLevels: BOT_LEVELS.map(({ level, name, description }) => ({ level, name, description })),
      defaultBotLevel: DEFAULT_BOT_LEVEL,
    } satisfies MetaResponse),
  );
  addTeamRoutes(router, storage.teams);
  addOpponentRoutes(router, storage.opponents);
  addReplayRoutes(router, storage.replays);
  addCalcRoutes(router);
  addCollectionRoutes(router, storage.collection);
  addMetagameRoutes(router, metagame, storage.opponents);
  addBackupRoutes(router, storage);
  return router;
}
