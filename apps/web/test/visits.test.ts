import { describe, expect, it } from 'vitest';
import { type CounterStore, handleVisits, VISITS_KEY } from '../functions/stats/visits';
import { LAST_VISIT_KEY, loadVisitCount, VISITS_URL, visitDay } from '../src/lib/visits';

function memoryKv(initial?: string): CounterStore & { data: Map<string, string> } {
  const data = new Map<string, string>(initial === undefined ? [] : [[VISITS_KEY, initial]]);
  return {
    data,
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => void data.set(key, value),
  };
}

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const request = (method: string) => new Request(`https://example.test${VISITS_URL}`, { method });

describe('visit counter function', () => {
  it('counts a POST and reads with GET', async () => {
    const kv = memoryKv();
    expect(await (await handleVisits(request('GET'), kv)).json()).toEqual({ count: 0 });
    expect(await (await handleVisits(request('POST'), kv)).json()).toEqual({ count: 1 });
    expect(await (await handleVisits(request('POST'), kv)).json()).toEqual({ count: 2 });
    expect(await (await handleVisits(request('GET'), kv)).json()).toEqual({ count: 2 });
    expect(kv.data.get(VISITS_KEY)).toBe('2');
  });

  it('recovers from a broken value', async () => {
    const response = await handleVisits(request('POST'), memoryKv('nonsense'));
    expect(await response.json()).toEqual({ count: 1 });
  });

  it('answers 503 without the KV binding and 405 to other methods', async () => {
    expect((await handleVisits(request('GET'), undefined)).status).toBe(503);
    expect((await handleVisits(request('DELETE'), memoryKv())).status).toBe(405);
  });
});

describe('loadVisitCount', () => {
  const kvFetch = (kv: CounterStore, methods: string[]): typeof fetch =>
    (async (_url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      methods.push(method);
      return handleVisits(request(method), kv);
    }) as typeof fetch;

  it('counts once per browser and day', async () => {
    const kv = memoryKv('41');
    const storage = memoryStorage();
    const methods: string[] = [];
    expect(await loadVisitCount(storage, kvFetch(kv, methods), '2026-12-05')).toBe(42);
    expect(await loadVisitCount(storage, kvFetch(kv, methods), '2026-12-05')).toBe(42);
    expect(await loadVisitCount(storage, kvFetch(kv, methods), '2026-12-06')).toBe(43);
    expect(methods).toEqual(['POST', 'GET', 'POST']);
    expect(storage.data.get(LAST_VISIT_KEY)).toBe('2026-12-06');
  });

  it('is null without a counter and does not mark the day', async () => {
    const storage = memoryStorage();
    const noBinding = (async () => handleVisits(request('POST'), undefined)) as typeof fetch;
    expect(await loadVisitCount(storage, noBinding)).toBe(null);
    expect(storage.data.has(LAST_VISIT_KEY)).toBe(false);
    // vite preview answers the SPA's index.html.
    const html = (async () => new Response('<!doctype html>', { status: 200 })) as typeof fetch;
    expect(await loadVisitCount(storage, html)).toBe(null);
    const offline = (async () => {
      throw new TypeError('offline');
    }) as typeof fetch;
    expect(await loadVisitCount(storage, offline)).toBe(null);
    expect(storage.data.has(LAST_VISIT_KEY)).toBe(false);
  });

  it('uses the UTC day', () => {
    expect(visitDay(new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-05');
  });
});
