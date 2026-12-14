const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const WEBHOOK_PATHS = new Set(['payments/razorpay/webhook']);

export function parseExactOrigin(
  raw: string | null | undefined,
  options: { allowPath?: boolean } = {},
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null' || trimmed.includes('*')) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    if (!options.allowPath) {
      if (u.pathname !== '/' || u.search !== '' || u.hash !== '') {
        return null;
      }
      if (trimmed.replace(/\/$/, '') !== u.origin) {
        return null;
      }
    }
    return u.origin;
  } catch {
    return null;
  }
}

export function buildProxyAllowedOrigins(
  env: NodeJS.ProcessEnv = process.env,
): Set<string> {
  const allowed = new Set<string>();

  const raw = [env.PUBLIC_APP_URL, env.ALLOWED_ORIGINS]
    .filter(Boolean)
    .join(',');
  for (const item of raw.split(',')) {
    const origin = parseExactOrigin(item, { allowPath: false });
    if (origin) {
      allowed.add(origin);
    }
  }

  if (env.NODE_ENV !== 'production') {
    allowed.add('http://localhost:3003');
    allowed.add('http://127.0.0.1:3003');
    allowed.add('http://localhost:3001');
    allowed.add('http://127.0.0.1:3001');
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }

  return allowed;
}

export function isProxyCsrfAllowed(input: {
  method: string;
  path: string;
  requestOrigin?: string;
  originHeader: string | null;
  refererHeader: string | null;
  hasAuthCookie: boolean;
  hasBearerAuth: boolean;
  env?: NodeJS.ProcessEnv;
}): { ok: true } | { ok: false; reason: string } {
  const method = input.method.toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    return { ok: true };
  }

  if (WEBHOOK_PATHS.has(input.path)) {
    return { ok: true };
  }

  if (input.hasBearerAuth && !input.hasAuthCookie) {
    return { ok: true };
  }

  const allowed = buildProxyAllowedOrigins(input.env);

  if (input.originHeader !== null) {
    const parsed = parseExactOrigin(input.originHeader, { allowPath: false });
    if (!parsed || !allowed.has(parsed)) {
      return { ok: false, reason: 'Untrusted request origin' };
    }
    return { ok: true };
  }

  if (input.refererHeader !== null) {
    const parsed = parseExactOrigin(input.refererHeader, { allowPath: true });
    if (!parsed || !allowed.has(parsed)) {
      return { ok: false, reason: 'Untrusted request referer' };
    }
    return { ok: true };
  }

  if (input.hasAuthCookie) {
    return {
      ok: false,
      reason: 'Missing Origin or Referer for cookie-authenticated mutation',
    };
  }

  return { ok: true };
}
