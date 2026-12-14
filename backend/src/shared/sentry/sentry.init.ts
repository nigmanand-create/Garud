import * as Sentry from '@sentry/node';

/** Initialize Sentry when SENTRY_DSN is set (P1-7). Safe no-op otherwise. */
export function initSentry(): void {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment:
      process.env.SENTRY_ENVIRONMENT ??
      process.env.GARUD_DEPLOY_ENV ??
      process.env.NODE_ENV ??
      'development',
    tracesSampleRate: parseFloat(
      process.env.SENTRY_TRACES_SAMPLE_RATE ?? '0.1',
    ),
    release: process.env.SENTRY_RELEASE,
    beforeSend(event) {
      return redactSentryEvent(event);
    },
  });
}

const SENSITIVE_HEADERS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-razorpay-signature',
]);
const SENSITIVE_KEYS = /password|token|secret|authorization|cookie/i;

export function redactSentryEvent<T extends Sentry.ErrorEvent>(event: T): T {
  if (event.request?.headers) {
    for (const key of Object.keys(event.request.headers)) {
      if (SENSITIVE_HEADERS.has(key.toLowerCase())) {
        event.request.headers[key] = '[Filtered]';
      }
    }
  }
  if (event.request?.cookies) {
    event.request.cookies = { filtered: '[Filtered]' };
  }
  if (event.extra) {
    for (const key of Object.keys(event.extra)) {
      if (SENSITIVE_KEYS.test(key)) {
        event.extra[key] = '[Filtered]';
      }
    }
  }
  return event;
}

export { Sentry };
