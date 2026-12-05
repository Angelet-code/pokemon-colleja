/**
 * A REST router without a framework or a network: requests and responses are plain objects.
 * The local server feeds it from Fastify; the worker of the static web, from `postMessage`
 * (ADR-0030). Paths are those of the protocol (`/api/teams/:id`).
 */
import { API_PREFIX, type ApiError, SavedIdSchema } from '@colleja/protocol';
import { z } from 'zod';

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequest {
  method: ApiMethod;
  /** With or without the `/api` prefix; a query string is ignored. */
  path: string;
  /** The JSON body, already parsed. */
  body?: unknown;
}

export interface ApiResponse {
  status: number;
  /** JSON body; absent for 204. */
  body?: unknown;
}

export interface RouteContext {
  params: Record<string, string>;
  body: unknown;
}

export type RouteHandler = (context: RouteContext) => Promise<ApiResponse> | ApiResponse;

/** A response that ends a handler early (bad request, not found…). */
export class ApiFailure extends Error {
  override name = 'ApiFailure';

  constructor(
    readonly status: number,
    readonly error: ApiError,
  ) {
    super(error.error);
  }
}

export const ok = (body: unknown): ApiResponse => ({ status: 200, body });
export const created = (body: unknown): ApiResponse => ({ status: 201, body });
export const noContent = (): ApiResponse => ({ status: 204 });

export function notFound(message: string): ApiFailure {
  return new ApiFailure(404, { error: message });
}

/** Validates a body (or params); on failure, 400 with the problems. */
export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new ApiFailure(400, {
    error: 'Petición no válida.',
    details: result.error.issues.map(
      (issue) => `${issue.path.join('.') || 'cuerpo'}: ${issue.message}`,
    ),
  });
}

/** `:id` of a saved team, opponent or replay. */
export const IdParamsSchema = z.object({ id: SavedIdSchema });

interface Route {
  method: ApiMethod;
  segments: string[];
  handler: RouteHandler;
}

export class ApiRouter {
  private readonly routes: Route[] = [];

  /** `pattern` without the prefix: `/teams/:id`. */
  add(method: ApiMethod, pattern: string, handler: RouteHandler): this {
    this.routes.push({ method, segments: split(pattern), handler });
    return this;
  }

  /** Whether some route answers this path (with any method). */
  matches(path: string): boolean {
    const segments = split(withoutPrefix(path));
    return this.routes.some((route) => match(route.segments, segments) !== null);
  }

  async handle(request: ApiRequest): Promise<ApiResponse> {
    const segments = split(withoutPrefix(request.path));
    // Static segments win over parameters (`/teams/import` before `/teams/:id`).
    const candidates = this.routes
      .filter((route) => route.method === request.method)
      .map((route) => ({ route, params: match(route.segments, segments) }))
      .filter((entry) => entry.params !== null)
      .sort((a, b) => staticCount(b.route) - staticCount(a.route));
    const found = candidates[0];
    if (!found?.params)
      return { status: 404, body: { error: 'No encontrado.' } satisfies ApiError };
    try {
      return await found.route.handler({ params: found.params, body: request.body });
    } catch (error) {
      if (error instanceof ApiFailure) return { status: error.status, body: error.error };
      throw error;
    }
  }
}

function withoutPrefix(path: string): string {
  const bare = path.split('?')[0] ?? '';
  return bare.startsWith(API_PREFIX) ? bare.slice(API_PREFIX.length) : bare;
}

function split(path: string): string[] {
  return path.split('/').filter((segment) => segment !== '');
}

function staticCount(route: Route): number {
  return route.segments.filter((segment) => !segment.startsWith(':')).length;
}

function match(pattern: string[], segments: string[]): Record<string, string> | null {
  if (pattern.length !== segments.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pattern.length; i++) {
    const expected = pattern[i] as string;
    const actual = segments[i] as string;
    if (expected.startsWith(':')) {
      try {
        params[expected.slice(1)] = decodeURIComponent(actual);
      } catch {
        return null;
      }
    } else if (expected !== actual) return null;
  }
  return params;
}
