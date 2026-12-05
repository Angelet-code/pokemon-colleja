/**
 * One player's connection: plays one battle at a time against the bot. The local server opens
 * one per WebSocket; the worker of the static web, one per page (ADR-0030). Messages are
 * handled one after another, in arrival order.
 */
import { type ClientMessage, parseClientMessage, type ServerMessage } from '@colleja/protocol';
import { TeamProblemsError } from '../teams';
import type { BattleManager } from './battle-manager';
import type { BattleRoom, MessageSink } from './battle-room';

export interface BattleConnectionOptions {
  /** An unexpected error while handling a message (the player gets an `internal` error). */
  onError?: (error: unknown) => void;
}

export class BattleConnection {
  private room: BattleRoom | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly manager: BattleManager,
    private readonly send: MessageSink,
    private readonly options: BattleConnectionOptions = {},
  ) {}

  /** A raw message from the player (JSON text). */
  receive(data: string): void {
    const parsed = parseClientMessage(data);
    if (!parsed.ok) {
      this.send({ type: 'battle:error', kind: 'message', message: parsed.error });
      return;
    }
    this.queue = this.queue
      .then(() => this.handle(parsed.message))
      .catch((error: unknown) => {
        this.options.onError?.(error);
        this.send({
          type: 'battle:error',
          battleId: this.room?.id,
          kind: 'internal',
          message: 'Error interno del servidor. Revisa el log del servidor.',
        } satisfies ServerMessage);
      });
  }

  /** Waits for the messages received so far (tests). */
  settled(): Promise<void> {
    return this.queue;
  }

  /** The player left: the battle stays (it can be resumed) until it is swept. */
  close(): void {
    this.room?.detach(this.send);
  }

  private async handle(message: ClientMessage): Promise<void> {
    if (message.type === 'battle:start') {
      // A new battle replaces the one this connection was playing.
      if (this.room) this.manager.delete(this.room.id);
      this.room = null;
      try {
        this.room = await this.manager.create(message);
      } catch (error) {
        if (!(error instanceof TeamProblemsError)) throw error;
        this.send({
          type: 'battle:error',
          kind: 'team',
          message: error.message,
          details: error.problems,
        });
        return;
      }
      this.room.attach(this.send);
      await this.room.start();
      return;
    }

    if (message.type === 'battle:resume') {
      const target = this.manager.get(message.battleId);
      if (!target) {
        this.send({
          type: 'battle:error',
          battleId: message.battleId,
          kind: 'not-found',
          message: 'Ese combate ya no existe en el servidor.',
        });
        return;
      }
      if (this.room && this.room !== target) this.room.detach(this.send);
      this.room = target;
      this.room.attach(this.send);
      await this.room.resume();
      return;
    }

    const room = this.room;
    if (!room || room.id !== message.battleId) {
      this.send({
        type: 'battle:error',
        battleId: message.battleId,
        kind: 'not-found',
        message: 'No estás jugando ese combate.',
      });
      return;
    }
    switch (message.type) {
      case 'battle:choose':
        return room.choose(message.choice);
      case 'battle:undo':
        return room.undo();
      case 'battle:rewind':
        return room.rewind(message.turn);
      case 'battle:forfeit':
        return room.forfeit();
      case 'battle:export':
        return room.exportReplay();
      case 'battle:save-replay':
        return room.saveReplay();
    }
  }
}
