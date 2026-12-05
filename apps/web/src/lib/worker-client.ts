/**
 * The page's side of the backend worker (static web, ADR-0030): one worker per page, REST
 * requests matched with their answers, and battle connections.
 */
import type { ServerMessage } from '@colleja/protocol';
import type { FromWorker, ToWorker, WorkerApiMethod } from '../backend/messages';

export interface WorkerResponse {
  status: number;
  body?: unknown;
}

type Pending = { resolve: (response: WorkerResponse) => void; reject: (error: Error) => void };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();
const battleListeners = new Map<number, (message: ServerMessage) => void>();

function backend(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../backend/worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<FromWorker>) => {
    const message = event.data;
    if (message.kind === 'battle') {
      battleListeners.get(message.connection)?.(message.message);
      return;
    }
    const request = pending.get(message.id);
    pending.delete(message.id);
    if (message.kind === 'api') request?.resolve({ status: message.status, body: message.body });
    else request?.reject(new Error(message.message));
  };
  worker.onerror = (event) => {
    console.error('Error del worker', event.message);
    for (const request of pending.values()) request.reject(new Error(event.message));
    pending.clear();
  };
  return worker;
}

function post(message: ToWorker): void {
  backend().postMessage(message);
}

/** A REST request answered by the worker. */
export function workerRequest(
  method: WorkerApiMethod,
  path: string,
  body?: unknown,
): Promise<WorkerResponse> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    post({ kind: 'api', id, method, path, ...(body === undefined ? {} : { body }) });
  });
}

/** A battle connection to the worker (what a WebSocket is to the server). */
export function workerBattleConnection(onMessage: (message: ServerMessage) => void) {
  const connection = nextId++;
  battleListeners.set(connection, onMessage);
  return {
    send: (data: string) => post({ kind: 'battle', connection, data }),
    close: () => {
      battleListeners.delete(connection);
      post({ kind: 'battle-close', connection });
    },
  };
}
