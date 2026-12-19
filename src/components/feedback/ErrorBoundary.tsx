import React from 'react'
import { reportError } from '@/lib/monitoring'

interface State {
  hasError: boolean
}

/**
 * Bắt lỗi render để không trắng trang. Lỗi tải chunk (sau khi deploy bản mới)
 * được xử lý bằng cách tải lại trang một lần.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
      error?.message || ''
    )
    if (isChunkError && !sessionStorage.getItem('nova_chunk_reload')) {
      sessionStorage.setItem('nova_chunk_reload', '1')
      window.location.reload()
      return
    }
    reportError(error, { componentStack: info.componentStack })
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 text-center">
        <div className="space-y-4 max-w-md">
          <h1 className="text-2xl font-black text-slate-900">Đã có lỗi xảy ra</h1>
          <p className="text-sm text-slate-500">
            Rất xin lỗi vì sự bất tiện. Vui lòng tải lại trang hoặc quay về trang chủ.
          </p>
          <div className="flex justify-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-slate-900 text-white text-xs font-bold"
            >
              Tải lại trang
            </button>
            <a href="/" className="px-5 py-2.5 rounded-full border border-slate-300 text-xs font-bold text-slate-700">
              Về trang chủ
            </a>
          </div>
        </div>
      </div>
    )
  }
}
