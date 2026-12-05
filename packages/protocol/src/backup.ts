/**
 * Backup of everything saved (`/api/backup`, ADR-0030): teams, opponents, replays and the
 * «PC de Bill» in one JSON file. It is how a visitor of the static web keeps their data (it
 * lives in their browser) and how saved data moves between the local app and the web.
 */
import { z } from 'zod';
import { CollectionSchema } from './collection';
import { SavedOpponentSchema } from './opponents';
import { SavedReplaySchema } from './replays';
import { TeamSchema } from './teams';

/** Version of the backup file. When it changes, keep reading the previous one. */
export const BACKUP_VERSION = 1;

const updatedAt = z.string().max(40);

export const BackupSchema = z.object({
  app: z.literal('colleja'),
  version: z.literal(BACKUP_VERSION),
  /** ISO date of the export. */
  exportedAt: z.string().max(40),
  teams: z.array(z.object({ team: TeamSchema, updatedAt })),
  opponents: z.array(z.object({ opponent: SavedOpponentSchema, updatedAt })),
  replays: z.array(z.object({ replay: SavedReplaySchema, updatedAt })),
  collection: z.object({ collection: CollectionSchema, updatedAt }).nullable(),
});

export type Backup = z.infer<typeof BackupSchema>;

/** `POST /api/backup`: what was restored (items with the same id are replaced). */
export interface RestoreBackupResponse {
  teams: number;
  opponents: number;
  replays: number;
  collection: boolean;
}
