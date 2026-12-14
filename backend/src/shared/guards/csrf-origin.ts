import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
} from '../../modules/identity/auth-cookies';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const WEBHOOK_PATHS = new Set([
  '/api/v1/payments/razorpay/webhook',
  '/payments/razorpay/webhook',
]);

export function parseExactOrigin(
  raw: string | undefined,
  options: { allowPath?: boolean } = {},
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null' || trimmed.includes('*')) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (!options.allowPath) {
      if (
        parsed.pathname !== '/' ||
        parsed.search !== '' ||
        parsed.hash !== ''
      ) {
        return null;
      }
      if (trimmed.replace(/\/$/, '') !== parsed.origin) {
        return null;
      }
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function buildAllowedOrigins(
  env: NodeJS.ProcessEnv = process.env,
): Set<string> {
  const origins = new Set<string>();
  const rawList = [env.PUBLIC_APP_URL, env.ALLOWED_ORIGINS, env.CORS_ORIGINS]
    .filter(Boolean)
    .join(',');

  for (const item of rawList.split(',')) {
    const origin = parseExactOrigin(item, { allowPath: false });
    if (origin) {
      origins.add(origin);
    }
  }

  if (env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3003');
    origins.add('http://127.0.0.1:3003');
    origins.add('http://localhost:3001');
    origins.add('http://127.0.0.1:3001');
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }

  return origins;
}

export function extractOrigin(
  headerValue: string | undefined,
  options: { allowPath?: boolean } = {},
): string | null {
  return parseExactOrigin(headerValue, options);
}

export function assertCsrfOriginForRequest(
  req: Pick<Request, 'method' | 'path' | 'originalUrl' | 'headers' | 'cookies'>,
  allowedOrigins: Set<string>,
): void {
  const method = (req.method ?? 'GET').toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    return;
  }

  const reqPath = (req.originalUrl ?? req.path ?? '').split('?')[0];
  if (WEBHOOK_PATHS.has(reqPath)) {
    return;
  }

  const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
  const hasAuthCookie = Boolean(
    cookies[ACCESS_COOKIE] || cookies[REFRESH_COOKIE],
  );
  const hasBearer = Boolean(
    typeof req.headers.authorization === 'string' &&
    req.headers.authorization.startsWith('Bearer '),
  );

  // Explicit machine/Bearer API requests without auth cookies do not use browser cookie ambient auth.
  if (hasBearer && !hasAuthCookie) {
    return;
  }

  const originHeader =
    typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const refererHeader =
    typeof req.headers.referer === 'string' ? req.headers.referer : undefined;

  if (originHeader !== undefined) {
    const origin = extractOrigin(originHeader, { allowPath: false });
    if (!origin || !allowedOrigins.has(origin)) {
      throw new ForbiddenException('Untrusted request origin');
    }
    return;
  }

  if (refererHeader !== undefined) {
    const refererOrigin = extractOrigin(refererHeader, { allowPath: true });
    if (!refererOrigin || !allowedOrigins.has(refererOrigin)) {
      throw new ForbiddenException('Untrusted request referer');
    }
    return;
  }

  // Fail closed when cookie-authenticated browser mutation lacks both Origin and Referer.
  if (hasAuthCookie) {
    throw new ForbiddenException(
      'Missing Origin or Referer for cookie-authenticated request',
    );
  }
}

@Injectable()
export class CsrfOriginMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    assertCsrfOriginForRequest(req, buildAllowedOrigins());
    next();
  }
}
