/** WebSocket endpoint: one connection plays one battle at a time against the bot. */
import { BATTLE_SOCKET_PATH, type ServerMessage } from '@colleja/protocol';
import { BattleConnection, type BattleManager } from '@colleja/service';
import type { FastifyInstance } from 'fastify';

export function registerBattleSocket(app: FastifyInstance, manager: BattleManager): void {
  app.get(BATTLE_SOCKET_PATH, { websocket: true }, (socket) => {
    const connection = new BattleConnection(
      manager,
      (message: ServerMessage) => {
        if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
      },
      {
        onError: (error) =>
          app.log.error({ err: error }, 'Error al procesar un mensaje del combate'),
      },
    );
    socket.on('message', (data) => connection.receive(data.toString()));
    socket.on('close', () => connection.close());
  });
}
