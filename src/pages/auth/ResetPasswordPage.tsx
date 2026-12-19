import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Eye, EyeOff, Lock, ShieldAlert } from 'lucide-react'
import { authService } from '@/services'
import { useToastStore } from '@/store'
import { resetPasswordSchema, type ResetPasswordFormData } from '@/utils'
import { Seo } from '@/components/seo/Seo'

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const { showToast } = useToastStore()

  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmNewPassword: '' },
  })

  const onSubmit = async (data: ResetPasswordFormData) => {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const message = await authService.resetPassword(token, data.newPassword)
      showToast(message, 'success')
      navigate('/dang-nhap', { replace: true })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Đặt lại mật khẩu không thành công'
      setErrorMessage(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const inputClass =
    'w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900'

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-slate-50/50">
      <Seo title="Đặt lại mật khẩu" noindex />
      <div className="max-w-md w-full">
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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Đặt Mật Khẩu Mới</h1>
          <p className="text-xs text-slate-500 mt-1">Tạo mật khẩu mới cho tài khoản của bạn</p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xl space-y-6">
          {!token ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-rose-900">
                <ShieldAlert className="w-4 h-4" />
                <span>Liên kết không hợp lệ</span>
              </div>
              <p>
                Liên kết đặt lại mật khẩu bị thiếu hoặc sai. Vui lòng{' '}
                <Link to="/quen-mat-khau" className="font-bold underline">
                  yêu cầu liên kết mới
                </Link>
                .
              </p>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-medium">
                  {errorMessage}{' '}
                  <Link to="/quen-mat-khau" className="font-bold underline">
                    Yêu cầu liên kết mới
                  </Link>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1">
                  <label htmlFor="newPassword" className="text-xs font-bold text-slate-700 block">
                    Mật khẩu mới *
                  </label>
                  <div className="relative">
                    <input
                      id="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      {...register('newPassword')}
                      placeholder="••••••••"
                      className={inputClass}
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="p-1.5 text-slate-400 hover:text-slate-600 absolute right-2.5 top-1/2 -translate-y-1/2"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.newPassword && (
                    <p className="text-[11px] text-rose-600">{errors.newPassword.message}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="confirmNewPassword" className="text-xs font-bold text-slate-700 block">
                    Xác nhận mật khẩu mới *
                  </label>
                  <div className="relative">
                    <input
                      id="confirmNewPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      {...register('confirmNewPassword')}
                      placeholder="••••••••"
                      className={inputClass}
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                  {errors.confirmNewPassword && (
                    <p className="text-[11px] text-rose-600">{errors.confirmNewPassword.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-bold transition-all shadow-md active:scale-[0.98] disabled:opacity-50"
                >
                  {isLoading ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu'}
                </button>
              </form>
            </>
          )}

          <div className="pt-4 border-t border-slate-100 text-center">
            <Link
              to="/dang-nhap"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại trang Đăng nhập</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
