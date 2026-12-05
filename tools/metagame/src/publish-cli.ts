/**
 * Publishes the active metagame snapshot (`storage/metagame/`) for the static web:
 * `apps/web/public/data/metagame.json` (versioned). `npm run meta:update` already does it.
 *
 *   npm run meta:publish
 */
import { FileMetagameStore } from '@colleja/metagame';
import { PUBLISHED_METAGAME, publishSnapshot } from './publish';

const snapshot = new FileMetagameStore().active();
if (!snapshot) {
  console.error('No hay ningún meta en storage/metagame/. Ejecuta antes npm run meta:update.');
  process.exit(1);
}
publishSnapshot(snapshot);
console.log(`Meta ${snapshot.id} publicado en ${PUBLISHED_METAGAME}`);
