import React, { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ShieldAlert, Loader2 } from 'lucide-react'
import { authService } from '@/services'
import { useAuthStore } from '@/store'
import { Seo } from '@/components/seo/Seo'

export const VerifyEmailPage: React.FC = () => {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const { isAuthenticated, refreshProfile } = useAuthStore()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error')
  const [message, setMessage] = useState(token ? '' : 'Liên kết xác thực bị thiếu hoặc không đúng.')
  const ran = useRef(false)

  useEffect(() => {
    // StrictMode chạy effect 2 lần ở dev; token chỉ dùng được 1 lần nên chặn lần gọi thứ hai
    if (!token || ran.current) return
    ran.current = true
    authService
      .verifyEmail(token)
      .then((msg) => {
        setStatus('success')
        setMessage(msg)
        if (isAuthenticated) void refreshProfile().catch(() => {})
      })
      .catch((err) => {
        setStatus('error')
        setMessage(err instanceof Error ? err.message : 'Xác thực thất bại')
      })
  }, [token, isAuthenticated, refreshProfile])

  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center space-y-5">
      <Seo title="Xác thực email" noindex />
      {status === 'loading' && (
        <>
          <Loader2 className="w-10 h-10 mx-auto text-slate-400 animate-spin" />
          <p className="text-sm text-slate-600">Đang xác thực email...</p>
        </>
      )}
      {status === 'success' && (
        <>
          <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" />
          <h1 className="text-xl font-black text-slate-900">Xác thực email thành công</h1>
          <p className="text-sm text-slate-500">{message}. Bạn đã có thể sử dụng đầy đủ tính năng của tài khoản.</p>
          <Link to={isAuthenticated ? '/tai-khoan' : '/dang-nhap'} className="inline-block px-6 py-3 rounded-full bg-slate-900 text-white text-xs font-bold">
            {isAuthenticated ? 'Về tài khoản của tôi' : 'Đăng nhập'}
          </Link>
        </>
      )}
      {status === 'error' && (
        <>
          <ShieldAlert className="w-12 h-12 mx-auto text-rose-500" />
          <h1 className="text-xl font-black text-slate-900">Không thể xác thực email</h1>
          <p className="text-sm text-slate-500">{message}</p>
          <p className="text-xs text-slate-400">
            Bạn có thể yêu cầu gửi lại email xác thực trong trang Tài khoản của tôi.
          </p>
          <Link to="/tai-khoan" className="inline-block px-6 py-3 rounded-full bg-slate-900 text-white text-xs font-bold">
            Về tài khoản
          </Link>
        </>
      )}
    </div>
  )
}
