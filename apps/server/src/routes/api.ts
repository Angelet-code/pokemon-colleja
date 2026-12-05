/**
 * REST API (`/api/*`): the router of `@colleja/service` behind Fastify (ADR-0030). The routes
 * that need Node (the bench, updating the metagame) are registered apart and win over this one.
 */
import { API_PREFIX } from '@colleja/protocol';
import type { ApiMethod, ApiRouter } from '@colleja/service';
import type { FastifyInstance } from 'fastify';

const METHODS: ApiMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
/** A backup with many replays is far over Fastify's 1 MiB default (`POST /api/backup`). */
const BODY_LIMIT = 64 * 1024 * 1024;

export function registerApi(app: FastifyInstance, router: ApiRouter): void {
  app.route({
    method: METHODS,
    url: `${API_PREFIX}/*`,
    bodyLimit: BODY_LIMIT,
    handler: async (request, reply) => {
      const response = await router.handle({
        method: request.method as ApiMethod,
        path: request.url,
        body: request.body,
      });
      reply.code(response.status);
      return response.body === undefined ? reply.send() : reply.send(response.body);
    },
  });
}
