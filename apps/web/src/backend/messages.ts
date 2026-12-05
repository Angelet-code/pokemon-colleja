/**
 * Messages between the page and its backend worker (ADR-0030). Plain data: the page never
 * imports the worker's code, only these types.
 */
import type { ServerMessage } from '@colleja/protocol';

export type WorkerApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Page → worker. */
export type ToWorker =
  /** A REST request of `lib/api.ts`. */
  | { kind: 'api'; id: number; method: WorkerApiMethod; path: string; body?: unknown }
  /** A battle message (JSON text, as on the WebSocket) of one connection. */
  | { kind: 'battle'; connection: number; data: string }
  /** The page closed that connection. */
  | { kind: 'battle-close'; connection: number };

/** Worker → page. */
export type FromWorker =
  | { kind: 'api'; id: number; status: number; body?: unknown }
  /** The worker failed to handle a request (a bug, not a 4xx). */
  | { kind: 'api-error'; id: number; message: string }
  | { kind: 'battle'; connection: number; message: ServerMessage };
