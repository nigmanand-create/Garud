import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/platform-api/v1/[...path]/route';

describe('P0-4 Next.js proxy route handler', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it('detects garud_access as first cookie and blocks missing Origin/Referer with 403', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    const req = new NextRequest('http://localhost:3003/platform-api/v1/auth/logout', {
      method: 'POST',
      headers: {
        cookie: 'garud_access=jwt-token; other=1',
      },
    });

    const res = await POST(req, { params: Promise.resolve({ path: ['auth', 'logout'] }) });
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards Origin and Referer upstream for trusted localhost:3003 in development', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    global.fetch = fetchMock as unknown as typeof fetch;

    const req = new NextRequest('http://localhost:3003/platform-api/v1/auth/logout', {
      method: 'POST',
      headers: {
        cookie: 'garud_refresh=refresh-token',
        origin: 'http://localhost:3003',
        referer: 'http://localhost:3003/dashboard',
      },
    });

    const res = await POST(req, { params: Promise.resolve({ path: ['auth', 'logout'] }) });
    expect(res.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const forwardedHeaders = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(forwardedHeaders.get('Origin')).toBe('http://localhost:3003');
    expect(forwardedHeaders.get('Referer')).toBe('http://localhost:3003/dashboard');
  });
});
