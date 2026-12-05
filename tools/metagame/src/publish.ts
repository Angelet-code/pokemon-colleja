/**
 * The metagame published with the static web (ADR-0030): a versioned copy of a snapshot in
 * `apps/web/public/data/metagame.json`, which the backend worker of the page reads. The static
 * web has no `storage/`, so this file is its only metagame.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type MetagameSnapshot, MetagameSnapshotSchema } from '@colleja/protocol';

export const PUBLISHED_METAGAME = fileURLToPath(
  new URL('../../../apps/web/public/data/metagame.json', import.meta.url),
);

/** Writes the snapshot (checked against the schema) for the static web. */
export function publishSnapshot(snapshot: MetagameSnapshot, path = PUBLISHED_METAGAME): void {
  const checked = MetagameSnapshotSchema.parse(snapshot);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(checked)}\n`, 'utf8');
}
