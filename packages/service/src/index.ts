/**
 * `@colleja/service`: the app without a server or a browser (ADR-0030). The REST API as a
 * router, the saved collections as interfaces and the battles against the bot. The local
 * server runs it behind Fastify with files; the static web, in a worker with IndexedDB.
 */
export { createApi } from './api';
export {
  type ApiMethod,
  type ApiRequest,
  type ApiResponse,
  ApiRouter,
  IdParamsSchema,
  parse,
} from './api/router';
export {
  BattleConnection,
  type BattleConnectionOptions,
} from './battles/battle-connection';
export {
  BattleManager,
  type BattleManagerOptions,
  DEFAULT_IDLE_TIMEOUT_MS,
  DEFAULT_PLAYER_NAME,
} from './battles/battle-manager';
export { BattleRoom, type BattleRoomInfo, type MessageSink } from './battles/battle-room';
export { randomId, randomSeed } from './ids';
export { MetagameCatalog, type MetagameSource, singleSnapshot } from './metagame';
export {
  COLLECTION_ID,
  COLLECTION_RECORD,
  type CollectionRepository,
  memoryStorage,
  OPPONENT_RECORD,
  type OpponentRepository,
  REPLAY_RECORD,
  type ReplayRepository,
  type SavedStorage,
  type StoredCollection,
  type StoredOpponent,
  type StoredReplay,
  type StoredTeam,
  TEAM_RECORD,
  type TeamRepository,
} from './storage/records';
export {
  MemoryRepository,
  type RecordFormat,
  type Repository,
  type Stored,
} from './storage/repository';
export {
  importMembers,
  readTeam,
  summarize,
  TeamProblemsError,
  type TeamReading,
  teamProblems,
} from './teams';
