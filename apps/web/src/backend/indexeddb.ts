/**
 * The saved collections in the browser's IndexedDB (ADR-0030): one object store per
 * collection, one record per item, with the same rules as the files of the local server
 * (record format and version, schema checked on every read and write, safe ids).
 */
import { SavedIdSchema } from '@colleja/protocol';
import {
  COLLECTION_ID,
  COLLECTION_RECORD,
  type CollectionRepository,
  OPPONENT_RECORD,
  REPLAY_RECORD,
  type RecordFormat,
  type Repository,
  randomId,
  type SavedStorage,
  type Stored,
  type StoredCollection,
  TEAM_RECORD,
} from '@colleja/service';

const DATABASE = 'colleja';
const DATABASE_VERSION = 1;
const STORES = [TEAM_RECORD.key, OPPONENT_RECORD.key, REPLAY_RECORD.key, COLLECTION_RECORD.key];

/** What a record looks like in IndexedDB. */
interface StoredRecord {
  id: string;
  version: number;
  updatedAt: string;
  item: unknown;
}

function promised<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function openDatabase(name = DATABASE): Promise<IDBDatabase> {
  const request = indexedDB.open(name, DATABASE_VERSION);
  request.onupgradeneeded = () => {
    for (const store of STORES) {
      if (!request.result.objectStoreNames.contains(store)) {
        request.result.createObjectStore(store, { keyPath: 'id' });
      }
    }
  };
  return promised(request);
}

export class IndexedDbRepository<K extends string, T extends { id: string }, C extends object>
  implements Repository<K, T, C>
{
  constructor(
    private readonly database: IDBDatabase,
    private readonly format: RecordFormat<K, T>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(): Promise<Stored<K, T>[]> {
    const records = await promised<StoredRecord[]>(this.store('readonly').getAll());
    return records
      .map((record) => this.read(record))
      .filter((stored): stored is Stored<K, T> => stored !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<Stored<K, T> | null> {
    if (!SavedIdSchema.safeParse(id).success) return null;
    const record = await promised<StoredRecord | undefined>(this.store('readonly').get(id));
    return record ? this.read(record) : null;
  }

  create(content: C): Promise<Stored<K, T>> {
    return this.put({ ...content, id: randomId() });
  }

  async update(id: string, content: C): Promise<Stored<K, T> | null> {
    if (!(await this.get(id))) return null;
    return this.put({ ...content, id });
  }

  async delete(id: string): Promise<boolean> {
    if (!(await this.get(id))) return false;
    await promised(this.store('readwrite').delete(id));
    return true;
  }

  /** Writes an item with its own id (the only collection, imported backups). */
  async put(candidate: C & { id: string }, updatedAt?: string): Promise<Stored<K, T>> {
    if (!SavedIdSchema.safeParse(candidate.id).success) {
      throw new Error(`Id no válido: "${candidate.id}".`);
    }
    // Never write what `read` would later refuse (the item would silently disappear).
    const item = this.format.schema.parse(candidate);
    const record: StoredRecord = {
      id: item.id,
      version: this.format.version,
      updatedAt: updatedAt ?? this.now().toISOString(),
      item,
    };
    await promised(this.store('readwrite').put(record));
    return this.stored(item, record.updatedAt);
  }

  private read(record: StoredRecord): Stored<K, T> | null {
    if (record.version !== this.format.version) return null;
    const item = this.format.schema.safeParse(record.item);
    if (!item.success) {
      console.warn(`Registro ilegible en ${this.format.key}/${record.id}: se ignora`, item.error);
      return null;
    }
    return this.stored({ ...item.data, id: record.id }, record.updatedAt);
  }

  private stored(item: T, updatedAt: string): Stored<K, T> {
    return { [this.format.key]: item, updatedAt } as Stored<K, T>;
  }

  private store(mode: IDBTransactionMode): IDBObjectStore {
    return this.database.transaction(this.format.key, mode).objectStore(this.format.key);
  }
}

class IndexedDbCollectionRepository implements CollectionRepository {
  private readonly items;

  constructor(database: IDBDatabase) {
    this.items = new IndexedDbRepository(database, COLLECTION_RECORD);
  }

  load(): Promise<StoredCollection | null> {
    return this.items.get(COLLECTION_ID);
  }

  save(content: { species: string[] }): Promise<StoredCollection> {
    return this.items.put({ ...content, id: COLLECTION_ID });
  }
}

/** Everything the visitor saves, in this browser. */
export function browserStorage(database: IDBDatabase): SavedStorage {
  return {
    teams: new IndexedDbRepository(database, TEAM_RECORD),
    opponents: new IndexedDbRepository(database, OPPONENT_RECORD),
    replays: new IndexedDbRepository(database, REPLAY_RECORD),
    collection: new IndexedDbCollectionRepository(database),
  };
}
