/**
 * The public visit counter: a Cloudflare Pages Function at `/stats/visits` (only on the public
 * web; see docs/guias/despliegue.md#contador-de-visitas).
 *
 *   - `GET` returns the count.
 *   - `POST` counts one visit and returns the new count. The page posts once per browser and
 *     day (`apps/web/src/lib/visits.ts`): nothing personal is stored, no IPs and no cookies.
 *
 * The count lives in the KV namespace bound as `VISITS` (bound in the Pages dashboard). Without
 * the binding it answers 503 and the page hides the counter. KV has no atomic increment: two
 * visits at the same instant may count as one, accepted for a counter that is only a detail.
 */

/** The part of a Workers KV namespace this function uses. */
export interface CounterStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface VisitsEnv {
  VISITS?: CounterStore;
}

export const VISITS_KEY = 'visits';

export async function handleVisits(request: Request, store: CounterStore | undefined) {
  if (!store) return json({ error: 'Sin contador' }, 503);
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({ error: 'Método no permitido' }, 405, { Allow: 'GET, POST' });
  }
  const stored = Number.parseInt((await store.get(VISITS_KEY)) ?? '0', 10);
  let count = Number.isFinite(stored) && stored > 0 ? stored : 0;
  if (request.method === 'POST') {
    count += 1;
    await store.put(VISITS_KEY, String(count));
  }
  return json({ count });
}

export const onRequest = (context: { request: Request; env: VisitsEnv }) =>
  handleVisits(context.request, context.env.VISITS);

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });
}
