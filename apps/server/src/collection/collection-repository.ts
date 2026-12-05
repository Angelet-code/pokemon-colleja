/**
 * The player's collection («PC de Bill»): the species they own in the real game. There is only
 * one, saved as `storage/collection/pc.json` with the same storage as the teams
 * (`FileJsonRepository`):
 *
 *   { "version": 1, "updatedAt": "…", "collection": { "id": "pc", "species": […] }, "export": "…" }
 *
 * `export` lists the names in Spanish, one per line, to read the file by hand.
 */
import type { Collection, CollectionContent } from '@colleja/protocol';
import {
  COLLECTION_ID,
  COLLECTION_RECORD,
  type CollectionRepository,
  type StoredCollection,
} from '@colleja/service';
import { FileJsonRepository, type JsonRepositoryOptions } from '../storage/json-repository';

export type { CollectionRepository, StoredCollection } from '@colleja/service';
export { COLLECTION_ID };

export class FileCollectionRepository
  extends FileJsonRepository<'collection', Collection, CollectionContent>
  implements CollectionRepository
{
  constructor(dir: string, options: JsonRepositoryOptions = {}) {
    super(dir, COLLECTION_RECORD, options);
  }

  load(): Promise<StoredCollection | null> {
    return this.get(COLLECTION_ID);
  }

  save(content: CollectionContent): Promise<StoredCollection> {
    return this.write({ ...content, id: COLLECTION_ID });
  }
}
