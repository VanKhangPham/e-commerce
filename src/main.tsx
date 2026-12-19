import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/feedback/ErrorBoundary'
import { initMonitoring } from './lib/monitoring'

void initMonitoring()

// Trang chạy ổn định 10 giây: cho phép tự reload lần sau nếu gặp lỗi tải chunk
// (đợi lâu để tránh vòng lặp reload khi server đang lỗi)
window.setTimeout(() => sessionStorage.removeItem('nova_chunk_reload'), 10_000)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
