import React, { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  LogIn,
  Eye,
  EyeOff,
  Mail,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
  Shield,
  User,
} from 'lucide-react'
import { useAuthStore, useToastStore, useCartStore, useWishlistStore, isDemoLoginEnabled } from '@/store'
import { SocialLoginButtons } from '@/components/auth/SocialLoginButtons'
import { canAccessAdmin } from '@/types'
import { loginSchema, type LoginFormData } from '@/utils'
import { Seo } from '@/components/seo/Seo'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, loginDemo, isLoading, isAuthenticated, role } = useAuthStore()
  const { showToast } = useToastStore()

  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Redirect destination after login
  const fromLocation = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/'

  // Auto redirect if already logged in
  useEffect(() => {
    if (isAuthenticated) {
      if (canAccessAdmin(role)) {
        navigate('/admin/dashboard', { replace: true })
      } else {
        navigate('/', { replace: true })
      }
    }
  }, [isAuthenticated, role, navigate])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const handleRoleRedirect = (userRole: string, defaultPath = '/') => {
    // Sync cart and wishlist with backend
    useCartStore.getState().syncWithBackend().catch(() => {})
    useWishlistStore.getState().syncWithBackend().catch(() => {})

    if (userRole === 'admin' || userRole === 'staff') {
      showToast('Đăng nhập thành công với quyền Quản trị viên! Đang chuyển hướng tới Trang Quản Trị...', 'success')
      navigate('/admin/dashboard', { replace: true })
    } else {
      showToast('Đăng nhập thành công! Chào mừng bạn quay trở lại.', 'success')
      const target = fromLocation && !fromLocation.startsWith('/admin') ? fromLocation : defaultPath
      navigate(target, { replace: true })
    }
  }

  const onSubmit = async (data: LoginFormData) => {
    setErrorMessage(null)
    try {
      const user = await login(data.email, data.password)
      handleRoleRedirect(user.role)
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Đăng nhập không thành công'
      setErrorMessage(errorMsg)
      showToast(errorMsg, 'error')
    }
  }

  const handleQuickDemoCustomer = async () => {
    setErrorMessage(null)
    try {
      const user = await loginDemo('user')
      handleRoleRedirect(user.role, '/')
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Đăng nhập demo thất bại'
      setErrorMessage(errorMsg)
    }
  }

  const handleQuickDemoAdmin = async () => {
    setErrorMessage(null)
    try {
      const user = await loginDemo('admin')
      handleRoleRedirect(user.role, '/admin/dashboard')
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Đăng nhập demo thất bại'
      setErrorMessage(errorMsg)
    }
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-slate-50/50">
      <Seo title="Đăng nhập" noindex />
      <div className="max-w-md w-full">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-4 group">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 flex items-center justify-center text-white font-black text-xl shadow-md group-hover:scale-105 transition-transform">
              N
            </div>
            <div className="flex flex-col text-left">
              <span className="text-2xl font-black tracking-tight text-slate-900">NOVA</span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 -mt-1">
                Commerce
              </span>
            </div>
          </Link>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Cổng Đăng Nhập Hệ Thống</h1>
          <p className="text-xs text-slate-500 mt-1">
            Đăng nhập tài khoản Khách hàng hoặc Quản trị viên (Tự động phân quyền giao diện)
          </p>
        </div>

        {/* Card Container */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xl space-y-6">
          {/* Quick Demo Login Banner */}
          {(isDemoLoginEnabled('user') || isDemoLoginEnabled('admin')) && (
          <div className="p-4 bg-gradient-to-r from-indigo-50/80 via-purple-50/50 to-sky-50/80 border border-indigo-100 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Tài Khoản Thử Nghiệm (Demo 1-Click)</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold">
                Tự chuyển trang
              </span>
            </div>

            {/* 2 Role Quick-Login Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {/* Customer Account Button */}
              {isDemoLoginEnabled('user') && (<button
                type="button"
                onClick={handleQuickDemoCustomer}
                disabled={isLoading}
                className="flex flex-col items-start p-2.5 bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-xs rounded-xl transition-all text-left group"
              >
                <div className="flex items-center gap-1.5 text-indigo-700 font-bold text-xs mb-1">
                  <User className="w-3.5 h-3.5 text-indigo-600" />
                  <span>1. Khách Hàng</span>
                </div>
                <div className="text-[10px] text-slate-500 leading-tight">
                  <span className="font-mono text-slate-700 font-semibold">Đăng nhập 1 chạm</span>
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                  <Zap className="w-3 h-3 fill-emerald-500 text-emerald-500" />
                  <span>Vào Giao diện Shop &rarr;</span>
                </div>
              </button>)}

              {/* Admin Account Button */}
              {isDemoLoginEnabled('admin') && (<button
                type="button"
                onClick={handleQuickDemoAdmin}
                disabled={isLoading}
                className="flex flex-col items-start p-2.5 bg-slate-900 text-white hover:bg-slate-800 hover:shadow-xs rounded-xl transition-all text-left group"
              >
                <div className="flex items-center gap-1.5 text-indigo-300 font-bold text-xs mb-1">
                  <Shield className="w-3.5 h-3.5 text-indigo-400" />
                  <span>2. Quản Trị Viên</span>
                </div>
                <div className="text-[10px] text-slate-300 leading-tight">
                  <span className="font-mono text-indigo-200 font-semibold">Đăng nhập 1 chạm</span>
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-indigo-300">
                  <Zap className="w-3 h-3 fill-indigo-400 text-indigo-400" />
                  <span>Vào Admin Panel &rarr;</span>
                </div>
              </button>)}
            </div>
          </div>
          )}

          {/* Error Message Box */}
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-medium">
              {errorMessage}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Email Field */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block"></label>
              <div className="relative">
                <input
                  type="email"
                  {...register('email')}
                  placeholder="Email"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
              {errors.email && (
                <p className="text-[11px] text-rose-600">{errors.email.message}</p>
              )}
            </div>

            {/* Password Field */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700"></label>
                <Link
                  to="/quen-mat-khau"
                  className="text-[11px] font-semibold text-indigo-600 hover:underline"
                >
                  Quên mật khẩu?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  placeholder="Mật khẩu"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 absolute right-2.5 top-1/2 -translate-y-1/2"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-[11px] text-rose-600">{errors.password.message}</p>
              )}
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded text-slate-900 focus:ring-slate-900 w-4 h-4 border-slate-300"
                />
                <span>Ghi nhớ phiên đăng nhập</span>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-slate-900 text-white rounded-2xl text-xs font-bold hover:bg-slate-800 transition-all shadow-md hover:shadow-lg active:scale-[0.98] disabled:opacity-50 mt-2"
            >
              <LogIn className="w-4 h-4" />
              <span>{isLoading ? 'Đang xác thực hệ thống...' : 'Đăng Nhập'}</span>
            </button>
          </form>

          <SocialLoginButtons onSuccess={(user) => handleRoleRedirect(user.role)} />

          {/* Switch to Register */}
          <div className="pt-4 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-500">
              Chưa có tài khoản tại NOVA?{' '}
              <Link to="/dang-ky" className="font-bold text-indigo-600 hover:underline">
                Đăng ký ngay
              </Link>
            </p>
          </div>
        </div>

        {/* Security Assurance */}
        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Hệ thống bảo mật dữ liệu đạt chuẩn mã hóa SSL 256-bit</span>
        </div>
      </div>
    </div>
  )
}
