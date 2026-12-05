/**
 * Entry of the backend worker of the static web (ADR-0030): opens the visitor's database,
 * loads the published metagame and hands every message to `Backend`. Messages that arrive
 * while it starts wait for it.
 */
import { MetagameSnapshotSchema } from '@colleja/protocol';
import { Backend } from './backend';
import { browserStorage, openDatabase } from './indexeddb';
import type { FromWorker, ToWorker } from './messages';

/** The metagame published with the web (`npm run meta:publish`). */
const METAGAME_URL = `${import.meta.env.BASE_URL}data/metagame.json`;

async function loadMetagame() {
  try {
    const response = await fetch(METAGAME_URL);
    if (!response.ok) return null;
    const parsed = MetagameSnapshotSchema.safeParse(await response.json());
    if (!parsed.success) console.warn('El meta publicado no es válido', parsed.error);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const post = (message: FromWorker) => self.postMessage(message);
const ready = Promise.all([openDatabase(), loadMetagame()]).then(
  ([database, snapshot]) => new Backend(browserStorage(database), snapshot, post),
);

self.onmessage = (event: MessageEvent<ToWorker>) => {
  void ready.then((backend) => backend.receive(event.data));
};
