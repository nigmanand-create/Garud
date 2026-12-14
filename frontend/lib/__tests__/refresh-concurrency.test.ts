import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../api/client';

describe('P0-2 Frontend cross-tab refresh single-flight coordination', () => {
  const originalFetch = global.fetch;
  const originalNavigator = global.navigator;
  const originalWindow = global.window;

  let storageMap: Map<string, string>;

  beforeEach(() => {
    storageMap = new Map<string, string>();
    const mockLocalStorage = {
      getItem: (k: string) => storageMap.get(k) ?? null,
      setItem: (k: string, v: string) => void storageMap.set(k, v),
      removeItem: (k: string) => void storageMap.delete(k),
    };
    vi.stubGlobal('window', {
      localStorage: mockLocalStorage,
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.stubGlobal('navigator', originalNavigator);
    vi.stubGlobal('window', originalWindow);
    vi.unstubAllGlobals();
  });

  it('deduplicates concurrent 401 refreshes in-tab via single-flight promise', async () => {
    let refreshCalls = 0;
    let dataCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return new Response(JSON.stringify({}), { status: 200 });
      }
      dataCalls += 1;
      if (dataCalls <= 2) {
        return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const [a, b] = await Promise.all([
      apiRequest<{ ok: boolean }>('/buyer/orders', { auth: true }),
      apiRequest<{ ok: boolean }>('/buyer/cart', { auth: true }),
    ]);

    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
    expect(refreshCalls).toBe(1);
  });

  it('skips duplicate /auth/refresh when another tab just refreshed inside Web Lock', async () => {
    storageMap.set('garud_auth_refreshed_at', String(Date.now()));
    const lockRequest = vi.fn(async (_name: string, cb: () => Promise<boolean>) => cb());
    vi.stubGlobal('navigator', { locks: { request: lockRequest } });

    let refreshCalls = 0;
    let dataCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return new Response(JSON.stringify({}), { status: 200 });
      }
      dataCalls += 1;
      if (dataCalls === 1) {
        return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await apiRequest<{ ok: boolean }>('/buyer/orders', { auth: true });
    expect(res).toEqual({ ok: true });
    expect(lockRequest).toHaveBeenCalledTimes(1);
    expect(refreshCalls).toBe(0);
  });
});
