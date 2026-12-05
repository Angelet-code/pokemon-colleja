/**
 * The metagame routes that need Node and the network (fase 20, ADR-0022). Reading the
 * snapshot and copying its teams are in `@colleja/service`.
 *
 *   GET  /api/metagame/latest    newest month published by Smogon
 *   POST /api/metagame/update    starts the update (202; 409 if running)
 */
import { API_PREFIX, type ApiError, UpdateMetagameRequestSchema } from '@colleja/protocol';
import { parse } from '@colleja/service';
import type { FastifyInstance } from 'fastify';
import type { MetagameManager } from '../metagame/metagame-manager';

const METAGAME = `${API_PREFIX}/metagame`;

export function registerMetagameRoutes(app: FastifyInstance, metagame: MetagameManager): void {
  app.get(`${METAGAME}/latest`, async () => metagame.latestMonth());

  app.post(`${METAGAME}/update`, async (request, reply) => {
    let body: ReturnType<typeof UpdateMetagameRequestSchema.parse>;
    try {
      body = parse(UpdateMetagameRequestSchema, request.body ?? {});
    } catch (error) {
      const failure = error as { status: number; error: ApiError };
      return reply.code(failure.status).send(failure.error);
    }
    if (!metagame.start(body)) {
      const error: ApiError = { error: 'Ya se está actualizando el meta.' };
      return reply.code(409).send(error);
    }
    return reply.code(202).send(metagame.update);
  });
}
