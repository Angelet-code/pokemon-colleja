/**
 * The local server: REST API and battles of `@colleja/service` (ADR-0030), the bench and
 * «Actualizar meta» (Node only), sprites and (in production) the web app.
 * `buildServer` does not listen, so tests use `inject` / `injectWS`.
 */
import { existsSync } from 'node:fs';
import { FileMetagameStore } from '@colleja/metagame';
import { API_PREFIX } from '@colleja/protocol';
import {
  BattleManager,
  type BattleManagerOptions,
  createApi,
  MetagameCatalog,
} from '@colleja/service';
import fastifyStatic from '@fastify/static';
import fastifyWebsocket from '@fastify/websocket';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { BenchManager, type BenchManagerOptions } from './bench/bench-manager';
import { FileBenchRepository } from './bench/bench-repository';
import { FileCollectionRepository } from './collection/collection-repository';
import {
  BENCH_DIR,
  COLLECTION_DIR,
  METAGAME_DIR,
  OPPONENTS_DIR,
  REPLAYS_DIR,
  SPRITES_DIR,
  TEAMS_DIR,
  WEB_DIST_DIR,
} from './config';
import { MetagameManager, type MetagameManagerOptions } from './metagame/metagame-manager';
import { FileOpponentRepository } from './opponents/opponent-repository';
import { FileReplayRepository } from './replays/replay-repository';
import { registerApi } from './routes/api';
import { registerBattleSocket } from './routes/battle-socket';
import { registerBenchRoutes } from './routes/bench';
import { registerBenchSocket } from './routes/bench-socket';
import { registerMetagameRoutes } from './routes/metagame';
import type { Repositories } from './storage/repositories';
import { FileTeamRepository } from './teams/team-repository';

export interface ServerOptions
  extends BattleManagerOptions,
    BenchManagerOptions,
    MetagameManagerOptions {
  logger?: FastifyServerOptions['logger'];
  /** Folder served at `/sprites/` (omitted or missing: 404, the UI falls back to text). */
  spritesDir?: string | null;
  /** Built web app served at `/` (omitted or missing: API only, Vite serves the UI). */
  webDir?: string | null;
  /**
   * Development (`npm run dev`): the web app lives in Vite at this URL. The server then skips
   * `webDir` (a stale build there would show an old UI) and redirects page requests to Vite.
   */
  devWebUrl?: string;
  /** How often idle battles are swept (ms). `0` disables the timer (tests). */
  sweepIntervalMs?: number;
  /** Folder of the saved teams (default `storage/teams/`; tests use a temporary one). */
  teamsDir?: string;
  /** Folder of the saved opponents (default `storage/opponents/`; tests use a temporary one). */
  opponentsDir?: string;
  /** Folder of the saved replays (default `storage/replays/`; tests use a temporary one). */
  replaysDir?: string;
  /** Folder of the saved benches (default `storage/bench/`; tests use a temporary one). */
  benchDir?: string;
  /** Folder of the collection (default `storage/collection/`; tests use a temporary one). */
  collectionDir?: string;
  /** Folder of the metagame snapshots (default `storage/metagame/`; tests use a temporary one). */
  metagameDir?: string;
}

export async function buildServer(options: ServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false });
  const onInvalid = (file: string, reason: string) =>
    app.log.warn({ file, reason }, 'Fichero guardado ilegible: se ignora');
  const repositories: Repositories = {
    teams: new FileTeamRepository(options.teamsDir ?? TEAMS_DIR, { onInvalid }),
    opponents: new FileOpponentRepository(options.opponentsDir ?? OPPONENTS_DIR, { onInvalid }),
    replays: new FileReplayRepository(options.replaysDir ?? REPLAYS_DIR, { onInvalid }),
    bench: new FileBenchRepository(options.benchDir ?? BENCH_DIR, { onInvalid }),
    collection: new FileCollectionRepository(options.collectionDir ?? COLLECTION_DIR, {
      onInvalid,
    }),
    metagame: new FileMetagameStore(options.metagameDir ?? METAGAME_DIR),
  };
  const battles = new BattleManager(repositories, repositories.metagame, options);
  const bench = new BenchManager(repositories, options);
  const metagame = new MetagameManager(repositories.metagame, options);
  const catalog = new MetagameCatalog(repositories.metagame, () => metagame.update);

  await app.register(fastifyWebsocket);
  registerApi(app, createApi(repositories, catalog));
  registerBattleSocket(app, battles);
  registerBenchRoutes(app, bench, repositories.bench);
  registerBenchSocket(app, bench);
  registerMetagameRoutes(app, metagame);

  const spritesDir = options.spritesDir === undefined ? SPRITES_DIR : options.spritesDir;
  if (spritesDir && existsSync(spritesDir)) {
    await app.register(fastifyStatic, {
      root: spritesDir,
      prefix: '/sprites/',
      decorateReply: false,
    });
  }

  const webDir = options.webDir === undefined ? WEB_DIST_DIR : options.webDir;
  if (options.devWebUrl) {
    const devWebUrl = options.devWebUrl.replace(/\/$/, '');
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith(API_PREFIX)) {
        return reply.redirect(`${devWebUrl}${request.url}`);
      }
      return reply.code(404).send({ error: 'No encontrado.' });
    });
  } else if (webDir && existsSync(webDir)) {
    await app.register(fastifyStatic, { root: webDir, prefix: '/', wildcard: false });
    // Client-side routes (React Router): unknown paths outside the API get the app shell.
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith(API_PREFIX)) {
        return reply.sendFile('index.html');
      }
      return reply.code(404).send({ error: 'No encontrado.' });
    });
  }

  const sweepIntervalMs = options.sweepIntervalMs ?? 60_000;
  if (sweepIntervalMs > 0) {
    const timer = setInterval(() => battles.sweep(), sweepIntervalMs);
    timer.unref();
    app.addHook('onClose', async () => clearInterval(timer));
  }
  app.addHook('onClose', async () => battles.disposeAll());
  app.addHook('onClose', async () => bench.disposeAll());
  app.addHook('onClose', async () => metagame.settled());
  app.decorate('battles', battles);
  app.decorate('bench', bench);
  app.decorate('metagame', metagame);
  return app;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Battles in memory (exposed for tests and diagnostics). */
    battles: BattleManager;
    /** The team bench (exposed for tests). */
    bench: BenchManager;
    /** The metagame and its update (exposed for tests). */
    metagame: MetagameManager;
  }
}
