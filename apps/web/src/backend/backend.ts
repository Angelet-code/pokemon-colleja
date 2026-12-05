/**
 * The app's logic inside the page (ADR-0030): `@colleja/service` with the visitor's storage
 * and the published metagame, answering the messages of `lib/worker-client.ts`. Independent
 * of the worker itself, so it is tested in Node with storage in memory.
 */
import type { MetagameSnapshot, ServerMessage } from '@colleja/protocol';
import {
  BattleConnection,
  BattleManager,
  createApi,
  MetagameCatalog,
  type SavedStorage,
  singleSnapshot,
} from '@colleja/service';
import type { FromWorker, ToWorker } from './messages';

/** Battles nobody plays are swept this often (the page may keep them for a reload). */
const SWEEP_MS = 60_000;

export class Backend {
  private readonly api;
  private readonly battles: BattleManager;
  private readonly connections = new Map<number, BattleConnection>();
  private readonly sweeper: ReturnType<typeof setInterval> | null;

  constructor(
    storage: SavedStorage,
    snapshot: MetagameSnapshot | null,
    private readonly post: (message: FromWorker) => void,
    options: { sweep?: boolean } = {},
  ) {
    const metagame = singleSnapshot(snapshot);
    this.api = createApi(storage, new MetagameCatalog(metagame));
    this.battles = new BattleManager(storage, metagame);
    this.sweeper =
      options.sweep === false ? null : setInterval(() => this.battles.sweep(), SWEEP_MS);
  }

  async receive(message: ToWorker): Promise<void> {
    switch (message.kind) {
      case 'api':
        try {
          const response = await this.api.handle(message);
          this.post({ kind: 'api', id: message.id, status: response.status, body: response.body });
        } catch (error) {
          console.error('Error en la API del navegador', error);
          this.post({ kind: 'api-error', id: message.id, message: String(error) });
        }
        return;
      case 'battle':
        this.connection(message.connection).receive(message.data);
        return;
      case 'battle-close':
        this.connections.get(message.connection)?.close();
        this.connections.delete(message.connection);
        return;
    }
  }

  /** Waits for the battle messages received so far (tests). */
  async settled(): Promise<void> {
    await Promise.all([...this.connections.values()].map((connection) => connection.settled()));
  }

  dispose(): void {
    if (this.sweeper) clearInterval(this.sweeper);
    this.battles.disposeAll();
  }

  private connection(id: number): BattleConnection {
    let connection = this.connections.get(id);
    if (!connection) {
      connection = new BattleConnection(
        this.battles,
        (message: ServerMessage) => this.post({ kind: 'battle', connection: id, message }),
        { onError: (error) => console.error('Error en el combate', error) },
      );
      this.connections.set(id, connection);
    }
    return connection;
  }
}
