/**
 * Giám sát lỗi frontend bằng Sentry (tuỳ chọn).
 * Chỉ tải SDK khi có VITE_SENTRY_DSN, nên không làm nặng bundle khi không dùng.
 */
type Reporter = (error: unknown, context?: Record<string, unknown>) => void

let reporter: Reporter | null = null

export async function initMonitoring(): Promise<void> {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
  if (!dsn) return
  try {
    const Sentry = await import('@sentry/react')
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_APP_VERSION as string | undefined,
      tracesSampleRate: 0.1,
    })
    reporter = (error, context) => Sentry.captureException(error, context ? { extra: context } : undefined)
  } catch (err) {
    console.warn('Không khởi tạo được Sentry:', err)
  }
}

export function reportError(error: unknown, context?: Record<string, unknown>): void {
  if (reporter) reporter(error, context)
  else if (import.meta.env.DEV) console.error(error, context)
}
