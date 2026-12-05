/**
 * Saved teams (PLAN §3.7), one readable JSON file per team in `storage/teams/<id>.json`:
 *
 *   { "version": 1, "updatedAt": "…", "team": { …Team }, "export": "Garchomp @ Life Orb
…" }
 *
 * Storage details (atomic writes, safe ids, unreadable files) live in `FileJsonRepository`;
 * the record format, in `@colleja/service`.
 */
import type { Team } from '@colleja/core';
import type { TeamContent } from '@colleja/protocol';
import { TEAM_RECORD, type TeamRepository } from '@colleja/service';
import { FileJsonRepository, type JsonRepositoryOptions } from '../storage/json-repository';

export type { StoredTeam, TeamRepository } from '@colleja/service';

export class FileTeamRepository
  extends FileJsonRepository<'team', Team, TeamContent>
  implements TeamRepository
{
  constructor(dir: string, options: JsonRepositoryOptions = {}) {
    super(dir, TEAM_RECORD, options);
  }
}
