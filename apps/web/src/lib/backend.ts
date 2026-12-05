/**
 * Where the app's logic runs, chosen when the web is built (ADR-0030):
 *
 *   - `server`: the local server (`npm run dev`, `npm start`), with `storage/`, the bench and
 *     «Actualizar meta».
 *   - `browser`: a worker in the page (`npm run build:static`), with everything saved in the
 *     browser. No bench and no metagame update.
 */
export type Backend = 'server' | 'browser';

export const BACKEND: Backend = import.meta.env.VITE_BACKEND === 'browser' ? 'browser' : 'server';

/** The local server is there: the bench and updating the metagame are available. */
export const HAS_SERVER = BACKEND === 'server';
