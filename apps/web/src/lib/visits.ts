/**
 * The visit counter of the public web (`/stats/visits`, a Cloudflare Pages Function in
 * `apps/web/functions/`). Each browser counts once a day: the day it last counted is kept in
 * localStorage, and nothing else about the visitor is sent or stored.
 */

export const VISITS_URL = '/stats/visits';
export const LAST_VISIT_KEY = 'colleja:last-visit';

/** Today as `YYYY-MM-DD` (UTC: the same day for everyone, close enough for a counter). */
export function visitDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Counts this visit if the browser has not counted today and returns the total, or `null` when
 * there is no counter (local web, preview, missing KV binding, offline).
 */
export async function loadVisitCount(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  fetcher: typeof fetch = fetch,
  today: string = visitDay(),
): Promise<number | null> {
  const counts = storage.getItem(LAST_VISIT_KEY) !== today;
  try {
    const response = await fetcher(VISITS_URL, { method: counts ? 'POST' : 'GET' });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    const count = (body as { count?: unknown } | null)?.count;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) return null;
    if (counts) storage.setItem(LAST_VISIT_KEY, today);
    return count;
  } catch {
    // Without the function (vite preview answers index.html), the body is not JSON.
    return null;
  }
}
