/**
 * The saved collections of the app and their record formats: teams, opponents, replays and the
 * collection («PC de Bill»). Shared by every storage (files, IndexedDB, memory).
 */
import { formatShowdownTeam, type Team } from '@colleja/core';
import { getName } from '@colleja/data';
import {
  type Collection,
  type CollectionContent,
  CollectionSchema,
  type OpponentContent,
  type ReplayContent,
  type SavedOpponent,
  SavedOpponentSchema,
  type SavedReplay,
  SavedReplaySchema,
  type TeamContent,
  TeamSchema,
} from '@colleja/protocol';
import { MemoryRepository, type RecordFormat, type Repository, type Stored } from './repository';

export type StoredTeam = Stored<'team', Team>;
export type TeamRepository = Repository<'team', Team, TeamContent>;
export const TEAM_RECORD: RecordFormat<'team', Team> = {
  key: 'team',
  schema: TeamSchema,
  version: 1,
  toExport: (team) => formatShowdownTeam(team.members),
};

export type StoredOpponent = Stored<'opponent', SavedOpponent>;
export type OpponentRepository = Repository<'opponent', SavedOpponent, OpponentContent>;
export const OPPONENT_RECORD: RecordFormat<'opponent', SavedOpponent> = {
  key: 'opponent',
  schema: SavedOpponentSchema,
  version: 1,
  toExport: (opponent) => formatShowdownTeam(opponent.members),
};

export type StoredReplay = Stored<'replay', SavedReplay>;
export type ReplayRepository = Repository<'replay', SavedReplay, ReplayContent>;
export const REPLAY_RECORD: RecordFormat<'replay', SavedReplay> = {
  key: 'replay',
  schema: SavedReplaySchema,
  version: 1,
};

export type StoredCollection = Stored<'collection', Collection>;
/** The player's collection: there is only one. */
export interface CollectionRepository {
  /** The saved collection, or `null` while nothing was saved yet. */
  load(): Promise<StoredCollection | null>;
  /** Replaces the whole collection. */
  save(content: CollectionContent): Promise<StoredCollection>;
}
/** Id (and file name) of the only collection. */
export const COLLECTION_ID = 'pc';
export const COLLECTION_RECORD: RecordFormat<'collection', Collection> = {
  key: 'collection',
  schema: CollectionSchema,
  version: 1,
  toExport: (collection) =>
    collection.species.map((species) => getName('species', species, 'es')).join('\n'),
};

/** Everything the user saves, as the API and the battles see it. */
export interface SavedStorage {
  teams: TeamRepository;
  opponents: OpponentRepository;
  replays: ReplayRepository;
  collection: CollectionRepository;
}

class MemoryCollectionRepository implements CollectionRepository {
  private readonly items = new MemoryRepository<'collection', Collection, CollectionContent>(
    COLLECTION_RECORD,
  );
  load(): Promise<StoredCollection | null> {
    return this.items.get(COLLECTION_ID);
  }
  save(content: CollectionContent): Promise<StoredCollection> {
    return this.items.put({ ...content, id: COLLECTION_ID });
  }
}

/** Everything in memory (tests). */
export function memoryStorage(): SavedStorage {
  return {
    teams: new MemoryRepository(TEAM_RECORD),
    opponents: new MemoryRepository(OPPONENT_RECORD),
    replays: new MemoryRepository(REPLAY_RECORD),
    collection: new MemoryCollectionRepository(),
  };
}
