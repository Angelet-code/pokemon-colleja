/**
 * Saved opponents (PLAN §3.7): a team for the bot plus its difficulty, one readable JSON file
 * each in `storage/opponents/<id>.json`:
 *
 *   { "version": 1, "updatedAt": "…", "opponent": { …SavedOpponent }, "export": "…" }
 *
 * Same storage as the teams (`FileJsonRepository`).
 */
import type { OpponentContent, SavedOpponent } from '@colleja/protocol';
import { OPPONENT_RECORD, type OpponentRepository } from '@colleja/service';
import { FileJsonRepository, type JsonRepositoryOptions } from '../storage/json-repository';

export type { OpponentRepository, StoredOpponent } from '@colleja/service';

export class FileOpponentRepository
  extends FileJsonRepository<'opponent', SavedOpponent, OpponentContent>
  implements OpponentRepository
{
  constructor(dir: string, options: JsonRepositoryOptions = {}) {
    super(dir, OPPONENT_RECORD, options);
  }
}
