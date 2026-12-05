/**
 * Saved replays (PLAN §3.7), one JSON file each in `storage/replays/<id>.json`:
 *
 *   { "version": 1, "updatedAt": "…", "replay": { …SavedReplay } }
 *
 * Saved only when the player asks for it. Same storage as teams and opponents.
 */
import type { ReplayContent, SavedReplay } from '@colleja/protocol';
import { REPLAY_RECORD, type ReplayRepository } from '@colleja/service';
import { FileJsonRepository, type JsonRepositoryOptions } from '../storage/json-repository';

export type { ReplayRepository, StoredReplay } from '@colleja/service';

export class FileReplayRepository
  extends FileJsonRepository<'replay', SavedReplay, ReplayContent>
  implements ReplayRepository
{
  constructor(dir: string, options: JsonRepositoryOptions = {}) {
    super(dir, REPLAY_RECORD, options);
  }
}
