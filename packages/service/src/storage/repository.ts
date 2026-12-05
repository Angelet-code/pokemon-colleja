/**
 * Storage of saved things (PLAN §3.7), as the API and the battles see it. Where items live is
 * up to each app: JSON files in `storage/` (the local server) or IndexedDB (the static web,
 * ADR-0030). `MemoryRepository` keeps them in memory (tests).
 */
import { SavedIdSchema } from '@colleja/protocol';
import type { z } from 'zod';
import { randomId } from '../ids';

/** A saved item under its key (`{ team, updatedAt }`), plus the date of the last save. */
export type Stored<K extends string, T> = { [P in K]: T } & {
  /** ISO date of the last save. */
  updatedAt: string;
};

export interface Repository<K extends string, T extends { id: string }, C> {
  /** Every saved item, most recently updated first. */
  list(): Promise<Stored<K, T>[]>;
  get(id: string): Promise<Stored<K, T> | null>;
  /** Creates an item with a new id. */
  create(content: C): Promise<Stored<K, T>>;
  /** Replaces an item; `null` if it does not exist. */
  update(id: string, content: C): Promise<Stored<K, T> | null>;
  /** `false` if it did not exist. */
  delete(id: string): Promise<boolean>;
  /** Writes an item with its own id, created or replaced (restoring a backup keeps its date). */
  put(item: C & { id: string }, updatedAt?: string): Promise<Stored<K, T>>;
}

/** What is stored and how its records look (a file, a database row…). */
export interface RecordFormat<K extends string, T> {
  /** Property of the record that holds the item. */
  key: K;
  /** Checked on every read and before every write. */
  schema: z.ZodType<T>;
  /** Record format version. When it changes, keep reading the previous one. */
  version: number;
  /** Convenience text copy saved next to the item (e.g. its Showdown export). */
  toExport?: (item: T) => string;
}

/** Saved items in memory, with the same rules as the files (schema, safe ids, order). */
export class MemoryRepository<K extends string, T extends { id: string }, C extends object>
  implements Repository<K, T, C>
{
  private readonly items = new Map<string, Stored<K, T>>();

  constructor(
    private readonly format: RecordFormat<K, T>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(): Promise<Stored<K, T>[]> {
    return [...this.items.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<Stored<K, T> | null> {
    return this.items.get(id) ?? null;
  }

  async create(content: C): Promise<Stored<K, T>> {
    return this.put({ ...content, id: randomId() });
  }

  async update(id: string, content: C): Promise<Stored<K, T> | null> {
    if (!this.items.has(id)) return null;
    return this.put({ ...content, id });
  }

  async delete(id: string): Promise<boolean> {
    return this.items.delete(id);
  }

  async put(candidate: C & { id: string }, updatedAt?: string): Promise<Stored<K, T>> {
    if (!SavedIdSchema.safeParse(candidate.id).success) {
      throw new Error(`Id no válido: "${candidate.id}".`);
    }
    const item = this.format.schema.parse(candidate);
    const stored = {
      [this.format.key]: item,
      updatedAt: updatedAt ?? this.now().toISOString(),
    } as Stored<K, T>;
    this.items.set(item.id, stored);
    return stored;
  }
}
