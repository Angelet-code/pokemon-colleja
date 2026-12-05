/**
 * Backup of everything saved (ADR-0030).
 *
 *   GET  /api/backup   teams, opponents, replays and the collection in one document
 *   POST /api/backup   restores a backup: items keep their id and date, and replace the saved
 *                      ones with the same id (the rest stay). The whole file is checked first.
 */
import { type Backup, BackupSchema, type RestoreBackupResponse } from '@colleja/protocol';
import type { SavedStorage } from '../storage/records';
import { type ApiRouter, ok, parse } from './router';

export function addBackupRoutes(router: ApiRouter, storage: SavedStorage): void {
  router.add('GET', '/backup', async () => {
    const [teams, opponents, replays, collection] = await Promise.all([
      storage.teams.list(),
      storage.opponents.list(),
      storage.replays.list(),
      storage.collection.load(),
    ]);
    return ok({
      app: 'colleja',
      version: 1,
      exportedAt: new Date().toISOString(),
      teams,
      opponents,
      replays,
      collection,
    } satisfies Backup);
  });

  router.add('POST', '/backup', async ({ body }) => {
    const backup = parse(BackupSchema, body);
    for (const { team, updatedAt } of backup.teams) {
      await storage.teams.put(team, updatedAt);
    }
    for (const { opponent, updatedAt } of backup.opponents) {
      await storage.opponents.put(opponent, updatedAt);
    }
    for (const { replay, updatedAt } of backup.replays) {
      await storage.replays.put(replay, updatedAt);
    }
    if (backup.collection) {
      const { id: _, ...content } = backup.collection.collection;
      await storage.collection.save(content);
    }
    return ok({
      teams: backup.teams.length,
      opponents: backup.opponents.length,
      replays: backup.replays.length,
      collection: backup.collection !== null,
    } satisfies RestoreBackupResponse);
  });
}
