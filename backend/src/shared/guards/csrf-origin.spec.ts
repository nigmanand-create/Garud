import { ForbiddenException } from '@nestjs/common';
import { ACCESS_COOKIE } from '../../modules/identity/auth-cookies';
import {
  assertCsrfOriginForRequest,
  buildAllowedOrigins,
} from './csrf-origin';

describe('P0-4 CsrfOriginMiddleware', () => {
  const allowed = buildAllowedOrigins({
    NODE_ENV: 'production',
    PUBLIC_APP_URL: 'https://garudhub.me',
    ALLOWED_ORIGINS: 'https://www.garudhub.me',
  } as unknown as NodeJS.ProcessEnv);

  const cookie = { [ACCESS_COOKIE]: 'jwt-token' };

  it('allows valid application origin on mutations', () => {
    expect(() =>
      assertCsrfOriginForRequest(
        {
          method: 'POST',
          path: '/api/v1/buyer/orders',
          originalUrl: '/api/v1/buyer/orders',
          headers: { origin: 'https://garudhub.me' },
          cookies: cookie,
        },
        allowed,
      ),
    ).not.toThrow();
  });

  it.each([
    ['untrusted origin', 'https://evil.com'],
    ['wrong scheme', 'http://garudhub.me'],
    ['wrong port', 'https://garudhub.me:8443'],
    ['lookalike hostname', 'https://garudhub.me.evil.com'],
    ['arbitrary subdomain', 'https://sub.garudhub.me'],
  ])('rejects %s (%s) with 403', (_label, badOrigin) => {
    expect(() =>
      assertCsrfOriginForRequest(
        {
          method: 'POST',
          path: '/api/v1/buyer/orders',
          originalUrl: '/api/v1/buyer/orders',
          headers: { origin: badOrigin },
          cookies: cookie,
        },
        allowed,
      ),
    ).toThrow(ForbiddenException);
  });

  it('fails closed when Origin and Referer are both missing on cookie-authenticated mutation', () => {
    expect(() =>
      assertCsrfOriginForRequest(
        {
          method: 'DELETE',
          path: '/api/v1/buyer/cart',
          originalUrl: '/api/v1/buyer/cart',
          headers: {},
          cookies: cookie,
        },
        allowed,
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows safe GET requests without Origin', () => {
    expect(() =>
      assertCsrfOriginForRequest(
        {
          method: 'GET',
          path: '/api/v1/buyer/orders',
          originalUrl: '/api/v1/buyer/orders',
          headers: {},
          cookies: cookie,
        },
        allowed,
      ),
    ).not.toThrow();
  });

  it('exempts Razorpay webhook and Bearer-only machine requests', () => {
    expect(() =>
      assertCsrfOriginForRequest(
        {
          method: 'POST',
          path: '/api/v1/payments/razorpay/webhook',
          originalUrl: '/api/v1/payments/razorpay/webhook',
          headers: {},
          cookies: {},
        },
        allowed,
      ),
    ).not.toThrow();

    expect(() =>
      assertCsrfOriginForRequest(
        {
          method: 'POST',
          path: '/api/v1/buyer/orders',
          originalUrl: '/api/v1/buyer/orders',
          headers: { authorization: 'Bearer machine-token' },
          cookies: {},
        },
        allowed,
      ),
    ).not.toThrow();
  });

  it('rejects wildcard, malformed, and path-bearing configured origins and does not trust localhost in production', () => {
    const prodAllowed = buildAllowedOrigins({
      NODE_ENV: 'production',
      PUBLIC_APP_URL: 'https://garudhub.me',
      ALLOWED_ORIGINS:
        'https://*.garudhub.me,not-a-url,https://app.garudhub.me/unexpected-path,https://www.garudhub.me',
    } as unknown as NodeJS.ProcessEnv);

    expect(prodAllowed.has('https://garudhub.me')).toBe(true);
    expect(prodAllowed.has('https://www.garudhub.me')).toBe(true);
    expect(prodAllowed.has('https://*.garudhub.me')).toBe(false);
    expect(prodAllowed.has('https://app.garudhub.me')).toBe(false);
    expect(prodAllowed.has('http://localhost:3000')).toBe(false);
    expect(prodAllowed.has('http://localhost:3001')).toBe(false);
    expect(prodAllowed.has('http://localhost:3003')).toBe(false);
  });

  it('allows configurable local origins and port 3003 in non-production', () => {
    const devAllowed = buildAllowedOrigins({
      NODE_ENV: 'development',
    } as unknown as NodeJS.ProcessEnv);

    expect(devAllowed.has('http://localhost:3003')).toBe(true);
    expect(devAllowed.has('http://127.0.0.1:3003')).toBe(true);
    expect(devAllowed.has('http://localhost:3001')).toBe(true);
  });

  it('rejects Origin header containing a path, query, or wildcard', () => {
    for (const badOrigin of [
      'https://garudhub.me/extra',
      'https://garudhub.me?x=1',
      'https://*.garudhub.me',
    ]) {
      expect(() =>
        assertCsrfOriginForRequest(
          {
            method: 'POST',
            path: '/api/v1/buyer/orders',
            originalUrl: '/api/v1/buyer/orders',
            headers: { origin: badOrigin },
            cookies: cookie,
          },
          allowed,
        ),
      ).toThrow(ForbiddenException);
    }
  });
});
