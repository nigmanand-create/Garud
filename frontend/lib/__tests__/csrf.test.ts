import { describe, expect, it } from 'vitest';
import { isProxyCsrfAllowed } from '../security/csrf';

describe('P0-4 Next.js Proxy CSRF validation', () => {
  const prodEnv = {
    NODE_ENV: 'production',
    PUBLIC_APP_URL: 'https://garudhub.me',
    ALLOWED_ORIGINS: 'https://www.garudhub.me',
  } as unknown as NodeJS.ProcessEnv;

  const base = {
    method: 'POST',
    path: 'buyer/orders',
    requestOrigin: 'https://garudhub.me',
    hasAuthCookie: true,
    hasBearerAuth: false,
    env: prodEnv,
  };

  it('allows matching origin', () => {
    expect(
      isProxyCsrfAllowed({
        ...base,
        originHeader: 'https://garudhub.me',
        refererHeader: null,
      }),
    ).toEqual({ ok: true });

    expect(
      isProxyCsrfAllowed({
        ...base,
        originHeader: 'https://www.garudhub.me',
        refererHeader: null,
      }),
    ).toEqual({ ok: true });
  });

  it('does not trust localhost or arbitrary requestOrigin in production', () => {
    expect(
      isProxyCsrfAllowed({
        ...base,
        requestOrigin: 'http://localhost:3003',
        originHeader: 'http://localhost:3003',
        refererHeader: null,
      }).ok,
    ).toBe(false);
  });

  it('allows localhost:3003 in development for isolated testing', () => {
    expect(
      isProxyCsrfAllowed({
        ...base,
        env: { NODE_ENV: 'development' } as unknown as NodeJS.ProcessEnv,
        originHeader: 'http://localhost:3003',
        refererHeader: null,
      }),
    ).toEqual({ ok: true });
  });

  it('rejects wrong scheme, port, lookalike host, and missing headers', () => {
    for (const bad of [
      'http://garudhub.me',
      'https://garudhub.me:8443',
      'https://garudhub.me.evil.com',
      'https://evil.com',
    ]) {
      const res = isProxyCsrfAllowed({
        ...base,
        originHeader: bad,
        refererHeader: null,
      });
      expect(res.ok).toBe(false);
    }

    const missing = isProxyCsrfAllowed({
      ...base,
      originHeader: null,
      refererHeader: null,
    });
    expect(missing.ok).toBe(false);
  });

  it('allows GET requests and Razorpay webhook', () => {
    expect(
      isProxyCsrfAllowed({
        ...base,
        method: 'GET',
        originHeader: null,
        refererHeader: null,
      }),
    ).toEqual({ ok: true });

    expect(
      isProxyCsrfAllowed({
        ...base,
        path: 'payments/razorpay/webhook',
        hasAuthCookie: false,
        originHeader: null,
        refererHeader: null,
      }),
    ).toEqual({ ok: true });
  });
});
