import * as Sentry from '@sentry/node';
import { env } from './env.js';

/** Bật Sentry khi có SENTRY_DSN. Không có DSN thì mọi hàm bên dưới là no-op. */
export const sentryEnabled = Boolean(env.SENTRY_DSN);

if (sentryEnabled) {
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    tracesSampleRate: env.isProduction ? 0.1 : 1.0,
  });
}

export function captureException(err: unknown, context?: Record<string, unknown>) {
  if (!sentryEnabled) return;
  Sentry.captureException(err, context ? { extra: context } : undefined);
}

export { Sentry };
